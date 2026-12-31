# Structured source handoff v1

Status: implemented local release candidate; no publication performed.

`kind: "mu.annotated-source"`, `schemaVersion: 1`, explicit logical `sourceId`,
`original`, filtered annotated `text`, and ordered `mappings`.
Each mapping has generatedStart/generatedEnd (offsets in text),
originalStart/originalEnd (offsets in original), line and column.
Offsets count JavaScript UTF-16 code units; ranges are half-open. Lines and
columns start at 1. Mappings cover retained complete lines (column 1), including
CR before LF; LF separators are implicit. Empty fully excluded output has no
ranges. No matching by line content: identical dropped/retained lines retain
separate original identities. Unknown versions, inconsistent text/ranges and
stale method source are rejected. This is integrity consistency, not a claim
of authenticated provenance. Artifacts include original source, including
excluded code: do not publish them as production output or include secrets.

BuildFilter: `filter({text, outputProfile:'structured-v1', sourceId:'model.js',
release:'Production'})` returns the object. Its Gulp transform retains Buffer
contents and adds `file.muSourceArtifact`. Use an explicit correct sourceId for
each input (a stream configuration applies its ID to all its files). Existing
text/annotated-v1 APIs are unchanged. Only remove mode; no unityvariants:
language selection remains with the metadata consumer. BUILD rules unchanged.

µVary: pass `{kind:'function', source:artifact.text, sourceArtifact:artifact}`
as a method body. GenerateClass validates it and preserves it under
`ClassArtifact.sourceOrigins[qualifiedMethodName]` and in the composition plan.
Generated lifecycle/helper methods without original input have no invented
origin. This first adapter expects one method per input artifact; extraction
from whole model files and template expansion require a later range adapter.

µJS2XXL: ConvertMethodSource accepts the artifact in place of its source string.
ConvertClass consumes sourceOrigins when they match the original method body.
Explicit targetMethods overrides do not inherit stale provenance. Return values
remain strings. Optional `context.sourceMap` / class options `sourceMap` array
receives `{method,sourceId,precision:'method',generatedStart:0,generatedEnd,
generatedText,inputMappings}`. Output positions refer to each emitted METHOD,
not the concatenated class. inputMappings refer to filtered input, not target
code. Errors carry `origin` with sourceId, method precision and original ranges.
This is not a token-level VLQ/Source Map v3 mapping or exact error-column mapping.

Tests cover CRLF, duplicate lines, UTF-16, empty output, JSON roundtrip, Gulp,
composition, C#/C++ generation, invalid inputs and diagnostic provenance.
