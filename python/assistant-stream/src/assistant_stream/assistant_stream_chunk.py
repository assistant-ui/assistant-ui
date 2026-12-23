from dataclasses import dataclass
from typing import Any, Dict, List, Literal, Optional, TypedDict, Union, get_args


PartProviderMetadata = dict[str, dict[str, Any]]


def _validate_provider_metadata(value: Any) -> None:
    if value is None:
        return
    if not isinstance(value, dict) or not all(
        isinstance(key, str) and isinstance(entry, dict) for key, entry in value.items()
    ):
        raise ValueError("provider_metadata must map provider names to dicts")


@dataclass
class TextPartStartChunk:
    parent_id: str | None = None
    provider_metadata: PartProviderMetadata | None = None
    type: str = "text-part-start"

    def __post_init__(self) -> None:
        _validate_provider_metadata(self.provider_metadata)


@dataclass
class TextDeltaChunk:
    text_delta: str
    type: str = "text-delta"
    parent_id: Optional[str] = None
    provider_metadata: PartProviderMetadata | None = None

    def __post_init__(self) -> None:
        _validate_provider_metadata(self.provider_metadata)


@dataclass
class ReasoningPartStartChunk:
    unstable_summary: Optional[str] = None
    parent_id: Optional[str] = None
    type: str = "reasoning-part-start"
    provider_metadata: PartProviderMetadata | None = None

    def __post_init__(self) -> None:
        _validate_provider_metadata(self.provider_metadata)


@dataclass
class ReasoningDeltaChunk:
    reasoning_delta: str
    type: str = "reasoning-delta"
    parent_id: Optional[str] = None
    provider_metadata: PartProviderMetadata | None = None

    def __post_init__(self) -> None:
        _validate_provider_metadata(self.provider_metadata)


@dataclass
class PartFinishChunk:
    parent_id: str | None = None
    provider_metadata: PartProviderMetadata | None = None
    type: str = "part-finish"

    def __post_init__(self) -> None:
        _validate_provider_metadata(self.provider_metadata)


@dataclass
class ToolCallBeginChunk:
    tool_call_id: str
    tool_name: str
    type: str = "tool-call-begin"
    parent_id: Optional[str] = None
    provider_executed: bool = False


@dataclass
class ToolCallDeltaChunk:
    tool_call_id: str
    args_text_delta: str
    type: str = "tool-call-delta"


@dataclass
class ToolCallArgsTextFinishChunk:
    tool_call_id: str
    args_text_delta: str = ""
    type: str = "tool-call-args-text-finish"


class _ToolCallApprovalId(TypedDict):
    id: str


class ToolCallApproval(_ToolCallApprovalId, total=False):
    approved: bool
    reason: str
    prompt: str
    isAutomatic: bool
    signature: str
    requestReason: str
    descriptor: Any
    inputSchemaInput: Any


@dataclass
class ToolCallApprovalChunk:
    tool_call_id: str
    approval: ToolCallApproval
    type: str = "tool-call-approval"

    def __post_init__(self) -> None:
        if not isinstance(self.approval, dict):
            raise ValueError("Approval must be a dict")
        self.approval = self.approval.copy()
        if not isinstance(self.approval.get("id"), str):
            raise ValueError("Approval id must be a string")
        if "approved" in self.approval and not isinstance(self.approval["approved"], bool):
            raise ValueError("The approved field must be a boolean when provided")


class ToolModelTextPart(TypedDict):
    type: Literal["text"]
    text: str


class _ToolModelFileFields(TypedDict):
    type: Literal["file"]
    data: str
    mediaType: str


class ToolModelFilePart(_ToolModelFileFields, total=False):
    filename: str


ToolModelContentPart = ToolModelTextPart | ToolModelFilePart


def _validate_model_content_part(part: Any) -> None:
    if not isinstance(part, dict):
        raise ValueError("model_content parts must be dicts")
    kind = part.get("type")
    if kind == "text":
        if not isinstance(part.get("text"), str):
            raise ValueError("a text model_content part needs a string text")
    elif kind == "file":
        if not isinstance(part.get("data"), str) or not isinstance(
            part.get("mediaType"), str
        ):
            raise ValueError(
                "a file model_content part needs string data and mediaType"
            )
        if "filename" in part and not isinstance(part["filename"], str):
            raise ValueError("a file model_content part filename must be a string")
    else:
        raise ValueError("model_content parts must have type 'text' or 'file'")


@dataclass
class ToolResultChunk:
    tool_call_id: str
    result: Any
    artifact: Any | None = None
    is_error: bool = False
    is_preliminary: bool = False
    type: str = "tool-result"
    messages: Any | None = None
    model_content: list[ToolModelContentPart] | None = None

    def __post_init__(self) -> None:
        if self.model_content is not None:
            for part in self.model_content:
                _validate_model_content_part(part)


@dataclass
class DataChunk:
    data: Any
    type: str = "data"


@dataclass
class DataPartChunk:
    name: str
    data: Any
    parent_id: str | None = None
    type: str = "data-part"

    def __post_init__(self) -> None:
        if not isinstance(self.name, str):
            raise ValueError("Data part name must be a string")

    def wire_fields(self) -> dict[str, Any]:
        fields = {"name": self.name, "data": self.data}
        if self.parent_id is not None:
            fields["parentId"] = self.parent_id
        return fields


@dataclass
class ErrorChunk:
    error: str
    type: str = "error"
    code: str | None = None
    severity: Literal["critical", "warning", "info"] | None = None


class _CallbackErrorChunk(ErrorChunk):
    """An unhandled exception whose message may contain server details."""


# Define ObjectStream operation types as TypedDict
class ObjectStreamSetOperation(TypedDict):
    path: List[str]
    value: Any
    type: Literal["set"]


class ObjectStreamAppendTextOperation(TypedDict):
    path: List[str]
    value: str
    type: Literal["append-text"]


ObjectStreamOperation = Union[ObjectStreamSetOperation, ObjectStreamAppendTextOperation]


@dataclass
class UpdateStateChunk:
    operations: List[ObjectStreamOperation]
    type: str = "update-state"


@dataclass
class SourceChunk:
    id: str
    url: str
    source_type: str = "url"
    title: Optional[str] = None
    type: str = "source"
    parent_id: Optional[str] = None


@dataclass
class DocumentSourceChunk:
    id: str
    title: str
    media_type: str
    filename: Optional[str] = None
    parent_id: Optional[str] = None
    type: str = "document-source"


@dataclass
class FileChunk:
    data: str
    mime_type: str
    type: str = "file"
    parent_id: Optional[str] = None


@dataclass
class AnnotationsChunk:
    annotations: List[Any]
    type: str = "annotations"


@dataclass
class StepStartChunk:
    message_id: str
    type: str = "step-start"


@dataclass
class StepFinishChunk:
    finish_reason: str
    input_tokens: int = 0
    output_tokens: int = 0
    is_continued: bool = False
    type: str = "step-finish"


@dataclass
class StepResetChunk:
    type: str = "step-reset"


FinishReason = Literal["stop", "length", "content-filter", "tool-calls", "error", "other", "unknown"]


@dataclass
class MessageFinishChunk:
    finish_reason: FinishReason
    input_tokens: int = 0
    output_tokens: int = 0
    type: str = "message-finish"

    def __post_init__(self) -> None:
        if self.finish_reason not in get_args(FinishReason):
            raise ValueError(f"Invalid finish_reason: {self.finish_reason!r}")


# Define the union type for AssistantStreamChunk
AssistantStreamChunk = Union[
    TextPartStartChunk,
    TextDeltaChunk,
    ReasoningDeltaChunk,
    ReasoningPartStartChunk,
    PartFinishChunk,
    ToolCallBeginChunk,
    ToolCallDeltaChunk,
    ToolCallArgsTextFinishChunk,
    ToolCallApprovalChunk,
    ToolResultChunk,
    DataChunk,
    DataPartChunk,
    ErrorChunk,
    UpdateStateChunk,
    SourceChunk,
    DocumentSourceChunk,
    FileChunk,
    AnnotationsChunk,
    StepStartChunk,
    StepFinishChunk,
    StepResetChunk,
    MessageFinishChunk,
]
