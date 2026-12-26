# Response Draft — Ticket <ID>

## Public payload

<!-- project/audience-appropriate greeting -->

<draft prose here — customer's language>

<!-- Ticket references in headings and prose use <a href="verified ticket URL">ticket label</a>.
     Missing a required verified URL blocks drafting; never guess a URL.
     For each image, cite (ver ImagenN), then place its bold caption immediately
     above <img src="verified remote image URL" alt="caption">. Place every
     caption and image at the end of the payload by default, after all prose and
     any collapsible block (such as a <details> query block); never interrupt
     the prose with an image. Move an image or its caption earlier only when the
     user explicitly asks for that position, and record that request in
     ## Internal-only metadata as `User placement request: <texto>`; if a
     corner case seems to need the image earlier, ask the user for that request
     first. The author never moves an image earlier on their own.
     Write the payload in prose first: prose is the default medium, and an image
     supports it rather than replacing it.
     The caption MUST start with the marker label and match it, e.g.
     **Imagen1 — El detalle del pedido muestra el artículo** — the label is the
     visible counterpart of (ver Imagen1); alt text is not rendered, so it is not
     a substitute for the label. Remote embeds get no automatic platform numbering.
     Include only public prose and remote embeds here, never local path mappings,
     reproduction queries or the self-audit. Template comments are not payload. -->

## Internal-only metadata — never publish

<!-- Record the user's explicit image-placement request on the next line,
     replacing <texto> with that request; omit the line when the user made no
     placement request. -->

User placement request: <texto>

<!-- Keep one mapping per public image reference, in narrative order:
     ImagenN: desc: caption | path: screenshots/response-N/NN_source_entity.png | url: verified remote image URL
     Every local path must resolve inside the ticket folder under screenshots/response-N/. Never invent path or URL; never point path at downloads/.
     These mappings support audit/archive metadata and are not posted-response prose. -->

### Reproduction queries

<!-- For every screenshot-backed query, retain its connection key, data source and
     verbatim query from the validation record here. No query ran: say so, never invent.
     After posting, archive from the selected own note's tool-returned public text;
     retain local mappings and query evidence separately, never label them as posted. -->

## Self-audit

<The response author writes PASS/FAIL block on every draft return>
