import random
from typing import Optional, Tuple, List, Any, Dict
from dataclasses import dataclass, field
from sqlalchemy.orm import Session
from app.models import Message, Conversation, MessageAudit
from app.config import settings
from app.services.persona_rule_service import PersonaRuleService


@dataclass
class PipelineContext:
    db: Session
    user_id: int
    conversation_id: int
    user_content: str
    client_msg_id: str

    rule: Any = None
    conversation: Any = None
    existing_user_msg: Any = None
    existing_assistant_msg: Any = None
    user_message: Any = None
    raw_response: str = ""
    speech_before: str = ""
    speech_after: str = ""
    filtered_content: str = ""
    sensitive_filtered: bool = False
    assistant_message: Any = None
    audit: Any = None


class PipelineStage:
    def process(self, context: PipelineContext) -> PipelineContext:
        raise NotImplementedError("Subclasses must implement process")


class ValidationStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.rule = PersonaRuleService.get_production_rule(context.db)
        if not context.rule:
            raise ValueError("未找到生产环境的人设规则")

        context.conversation = context.db.query(Conversation).filter(
            Conversation.id == context.conversation_id,
            Conversation.user_id == context.user_id
        ).first()
        if not context.conversation:
            raise ValueError("会话不存在")

        if context.conversation.is_archived:
            raise ValueError("归档会话只读，无法发送消息")

        if context.conversation.message_count >= settings.MAX_MESSAGES_PER_SESSION:
            raise ValueError(
                f"单会话消息上限为{settings.MAX_MESSAGES_PER_SESSION}条，请新建会话"
            )

        return context


class IdempotencyCheckStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        existing_msg = context.db.query(Message).filter(
            Message.client_msg_id == context.client_msg_id
        ).first()
        if existing_msg:
            context.existing_user_msg = existing_msg
            context.existing_assistant_msg = context.db.query(Message).filter(
                Message.conversation_id == context.conversation_id,
                Message.role == "assistant",
                Message.id > existing_msg.id
            ).order_by(Message.id.asc()).first()
        return context


class UserMessagePersistenceStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.user_message = Message(
            conversation_id=context.conversation_id,
            user_id=context.user_id,
            role="user",
            content=context.user_content,
            client_msg_id=context.client_msg_id,
            persona_rule_version=context.rule.version
        )
        context.db.add(context.user_message)
        context.db.flush()
        return context


class LLMGenerationStage(PipelineStage):
    TEMPLATES = [
        "主人～{user_input}，人家好喜欢跟主人聊天呢～",
        "啊啦～主人说的是{user_input}吗？魅魔可是很懂主人的心思哦♡",
        "唔...{user_input}...主人真是坏心眼呢～不过人家喜欢♡",
        "嘻嘻～主人说「{user_input}」，魅魔都记下来了哦，要好好服侍主人呢～",
        "主人～人家听到了哦～{user_input}，要抱抱才能继续呢♡",
        "啊啦啊啦～主人的指令是{user_input}吗？魅魔这就去办～",
        "主人～人家虽然是魅魔，但也很听主人话的哦～{user_input}，记住了♡",
    ]

    def process(self, context: PipelineContext) -> PipelineContext:
        template = random.choice(self.TEMPLATES)
        user_input = context.user_content[:50] if len(context.user_content) > 50 else context.user_content
        context.raw_response = template.format(user_input=user_input)
        return context


class SpeechPatternStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.speech_before = context.raw_response
        context.speech_after = self.apply_speech_pattern(
            context.raw_response, context.rule.speech_pattern
        )
        return context

    @staticmethod
    def apply_speech_pattern(text: str, speech_pattern: str) -> str:
        if not speech_pattern or not speech_pattern.strip():
            raise ValueError("口癖规则不能为空")

        result = text
        has_pattern = False

        pattern_parts = speech_pattern.split("|")
        for part in pattern_parts:
            part = part.strip()
            if not part:
                continue

            if part.startswith("suffix:"):
                has_pattern = True
                suffix = part.replace("suffix:", "").strip()
                if not result.endswith(suffix):
                    result = result + suffix
            elif part.startswith("prefix:"):
                has_pattern = True
                prefix = part.replace("prefix:", "").strip()
                if not result.startswith(prefix):
                    result = prefix + result
            elif part.startswith("replace:"):
                has_pattern = True
                replace_part = part.replace("replace:", "").strip()
                if "->" in replace_part:
                    old, new = replace_part.split("->", 1)
                    result = result.replace(old.strip(), new.strip())
            else:
                raise ValueError(f"无效的口癖规则: {part}")

        if not has_pattern:
            raise ValueError("口癖规则为空或无效")

        return result


class SensitiveFilterStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.filtered_content, context.sensitive_filtered = self.filter(
            context.speech_after
        )
        return context

    @classmethod
    def filter(cls, text: str) -> Tuple[str, bool]:
        filtered = text
        has_sensitive = False
        for word in settings.SENSITIVE_WORDS:
            if word in filtered:
                has_sensitive = True
                filtered = filtered.replace(word, "*" * len(word))
        return filtered, has_sensitive


class AssistantMessagePersistenceStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.assistant_message = Message(
            conversation_id=context.conversation_id,
            user_id=context.user_id,
            role="assistant",
            content=context.filtered_content,
            persona_rule_version=context.rule.version
        )
        context.db.add(context.assistant_message)
        context.db.flush()
        return context


class AuditPersistenceStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.audit = MessageAudit(
            message_id=context.assistant_message.id,
            original_content=context.raw_response,
            processed_content=context.filtered_content,
            persona_rule_version=context.rule.version,
            speech_pattern_before=context.speech_before,
            speech_pattern_after=context.speech_after,
            sensitive_filtered=context.sensitive_filtered
        )
        context.db.add(context.audit)

        context.conversation.message_count += 2
        return context


class CommitStage(PipelineStage):
    def process(self, context: PipelineContext) -> PipelineContext:
        context.db.commit()
        context.db.refresh(context.user_message)
        context.db.refresh(context.assistant_message)
        return context


class MessagePipeline:
    def __init__(self, stages: List[PipelineStage]):
        self.stages = stages

    def run(self, context: PipelineContext) -> PipelineContext:
        for stage in self.stages:
            context = stage.process(context)
        return context


class MessagePipelineService:
    def __init__(self, db: Session):
        self.db = db

    def process_message(self, user_id: int, conversation_id: int,
                        user_content: str, client_msg_id: str):
        context = PipelineContext(
            db=self.db,
            user_id=user_id,
            conversation_id=conversation_id,
            user_content=user_content,
            client_msg_id=client_msg_id
        )

        fast_path_stages = [
            ValidationStage(),
            IdempotencyCheckStage(),
        ]

        pipeline = MessagePipeline(fast_path_stages)

        try:
            context = pipeline.run(context)

            if context.existing_user_msg:
                return context.existing_user_msg, context.existing_assistant_msg

            full_pipeline_stages = [
                UserMessagePersistenceStage(),
                LLMGenerationStage(),
                SpeechPatternStage(),
                SensitiveFilterStage(),
                AssistantMessagePersistenceStage(),
                AuditPersistenceStage(),
                CommitStage(),
            ]

            full_pipeline = MessagePipeline(full_pipeline_stages)
            context = full_pipeline.run(context)

            return context.user_message, context.assistant_message

        except Exception as e:
            self.db.rollback()
            raise e


class SensitiveFilterService:
    @classmethod
    def filter(cls, text: str) -> Tuple[str, bool]:
        return SensitiveFilterStage.filter(text)


class SpeechPatternService:
    @staticmethod
    def apply_speech_pattern(text: str, speech_pattern: str) -> str:
        return SpeechPatternStage.apply_speech_pattern(text, speech_pattern)


class LLMMockService:
    @classmethod
    def generate_response(cls, user_message: str, system_prompt: str) -> str:
        return LLMGenerationStage()._generate_response(user_message)

    def _generate_response(self, user_message: str) -> str:
        template = random.choice(LLMGenerationStage.TEMPLATES)
        user_input = user_message[:50] if len(user_message) > 50 else user_message
        return template.format(user_input=user_input)
