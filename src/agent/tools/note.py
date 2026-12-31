"""Tiny in-memory scratchpad for agent notes."""
from __future__ import annotations


class NoteStore:
    def __init__(self) -> None:
        self._notes: list[str] = []

    def add(self, text: str) -> None:
        self._notes.append(text)

    def all(self) -> list[str]:
        return list(self._notes)
