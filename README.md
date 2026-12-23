# Wati9ati

A responsive Moroccan administrative-document information website built with Next.js, React, TypeScript, Tailwind CSS, and Lucide icons.

## Gemini + local procedure chatbot

The assistant reads administrative procedure information only from `jsons/data.json`. Its server-side BM25 index retrieves the relevant procedure sections locally; Gemini 3.5 Flash Lite receives only those sections and returns a validated structured answer. Arabic is the default response language, with French also available. Greetings and brief small talk are handled conversationally by Gemini without sending local procedure data. The index is reused in memory and refreshed when the data file changes. Chatbot requests do not call Idarati, Supabase, or Cohere.

1. Set `GEMINI_API_KEY` in `.env.local` for the chatbot. Keep it server-only; never use a `NEXT_PUBLIC_` prefix.
2. Run `npm run dev`, then open `/assistant`. `jsons/data.json` is the chatbot's only administrative-information source. The loader accepts a JSON object, JSON array, or the current whitespace-separated top-level procedure objects, and ignores nested linked-procedure records. An incomplete final top-level record is logged and excluded rather than partially indexed.
3. Run `npm run test:assistant` for local retrieval, response validation, and mocked Gemini integration tests.

The separate legacy ingestion script and Supabase/Cohere integration remain available for other workflows; they are not used by the chatbot.
