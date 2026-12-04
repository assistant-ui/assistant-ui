from assistant_stream.assistant_stream_chunk import DocumentSourceChunk


def document_source_fields(chunk: DocumentSourceChunk) -> dict[str, str]:
    fields = {
        "sourceType": "document",
        "id": chunk.id,
        "title": chunk.title,
        "mediaType": chunk.media_type,
    }
    if chunk.filename is not None:
        fields["filename"] = chunk.filename
    if chunk.parent_id is not None:
        fields["parentId"] = chunk.parent_id
    return fields
