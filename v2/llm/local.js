// Optional CPU inference. No HTTP listener, credentials, telemetry or model downloads.
import { getLlama, LlamaChatSession, QwenChatWrapper } from "node-llama-cpp";
import { modelFile, verify } from "./verify.js";

export async function createLocalChat() {
  await verify();
  const llama = await getLlama({
    gpu: false,
    build: "never",
    progressLogs: false,
  });
  const model = await llama.loadModel({ modelPath: modelFile });
  const context = await model.createContext({
    contextSize: 3072,
    threads: 3,
    sequences: 1,
  });
  const chatWrapper = new QwenChatWrapper({ thoughts: "discourage" });
  let active = false;
  return {
    async reply(question, prior, topic) {
      if (active) throw Error("Model busy");
      active = true;
      let session;
      try {
        session = new LlamaChatSession({
          contextSequence: context.getSequence(),
          chatWrapper,
          systemPrompt: [
            "You are Covert, a friendly spirits tasting concierge. Reply directly in one or two concise English sentences. Offer practical sensory suggestions and invite personal observations.",
            "Use the previous conversation to resolve follow-ups. You cannot take actions or look up products. Never invent collection facts, flavors, amounts, price, strength, health claims, or links. Do not recommend more consumption.",
            topic
              ? "The current tasting order is already selected, lightest first. " +
                topic
              : "No named bottle is specified.",
          ].join(" "),
        });
        const history = session.getChatHistory();
        for (const turn of prior)
          history.push(
            { type: "user", text: turn.question },
            { type: "model", response: [turn.text] },
          );
        session.setChatHistory(history);
        const answer = await session.prompt(question, {
          maxTokens: 112,
          temperature: 0.15,
          seed: 17,
          signal: AbortSignal.timeout(16000),
        });
        return answer.trim();
      } finally {
        session?.dispose({ disposeSequence: true });
        active = false;
      }
    },
    close: () => llama.dispose(),
  };
}
