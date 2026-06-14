from typing import Optional, Tuple, List
from datetime import datetime
from sqlalchemy.orm import Session
from app.models import MessageAudit, Message
from app.config import settings


class AuditMessageQuery:
    def __init__(self, db: Session):
        self.db = db
        self.query = db.query(
            MessageAudit,
            Message.user_id
        ).join(
            Message, MessageAudit.message_id == Message.id
        )

    def filter_user_id(self, user_id: Optional[int]):
        if user_id:
            self.query = self.query.filter(Message.user_id == user_id)
        return self

    def filter_keyword(self, keyword: Optional[str]):
        if keyword:
            self.query = self.query.filter(
                (MessageAudit.original_content.contains(keyword)) |
                (MessageAudit.processed_content.contains(keyword))
            )
        return self

    def filter_time_range(self, start_time: Optional[datetime], end_time: Optional[datetime]):
        if start_time:
            self.query = self.query.filter(MessageAudit.created_at >= start_time)
        if end_time:
            self.query = self.query.filter(MessageAudit.created_at <= end_time)
        return self

    def apply_filters(self, user_id: Optional[int] = None,
                      keyword: Optional[str] = None,
                      start_time: Optional[datetime] = None,
                      end_time: Optional[datetime] = None):
        return (self
                .filter_user_id(user_id)
                .filter_keyword(keyword)
                .filter_time_range(start_time, end_time))

    def count(self) -> int:
        return self.query.count()

    def get_paginated(self, page: int, page_size: int) -> Tuple[List, int]:
        total = self.count()
        results = (self.query
                   .order_by(MessageAudit.created_at.desc())
                   .offset((page - 1) * page_size)
                   .limit(page_size)
                   .all())

        audits = []
        for audit, user_id in results:
            audit.user_id = user_id
            audits.append(audit)

        return audits, total

    def get_all_for_export(self) -> Tuple[List, int]:
        total = self.count()
        if total > settings.CSV_EXPORT_MAX_ROWS:
            raise ValueError(
                f"导出数据超过上限{settings.CSV_EXPORT_MAX_ROWS}条，请缩小筛选范围"
            )

        results = (self.query
                   .order_by(MessageAudit.created_at.desc())
                   .all())

        audits = []
        for audit, user_id in results:
            audit.user_id = user_id
            audits.append(audit)

        return audits, total
