import assert from "node:assert/strict";
import { createLocalChat } from "./local.js";
import { dialogue } from "../intelligence/dialogue.js";
const chat = await createLocalChat();
const d = dialogue(chat);
try {
  const info = {
    key: "test",
    conversation: crypto.randomUUID(),
    rev: 1,
    rows: [{ name: "Oban", notes: "PRIVATE_TEST" }],
    base: { model: "Private", title: "Find a bottle" },
    permit: () => true,
  };
  for (const question of [
    "I am new to tasting Scotch. How should I approach the aroma?",
    "What if it is too intense?",
  ]) {
    const r = await d.respond({ ...info, question });
    assert.match(r.model, /Qwen3/);
    assert(!r.text.includes("PRIVATE_TEST") && r.text.length > 10);
    console.log(r.text);
  }
} finally {
  await chat.close();
}
