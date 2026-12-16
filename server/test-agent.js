
import dotenv from "dotenv";
import { createFalClient } from "@fal-ai/client";
import process from "node:process";

dotenv.config();

if (!process.env.FAL_KEY) {
  throw new Error("FAL_KEY is missing from the .env file");
}

const agent = createFalClient().agent;

async function testAgent() {
  try {
    console.log("Connecting to fal Agent...");

    const response = await agent.run({
      input: "Generate a professional product photograph of a blue ceramic coffee mug on a minimal white background."
    });

    console.log("\nAgent Status:", response.status);
    console.log("Agent Response:", response.output_text);
    console.log("Phase:", response.fal?.phase);

    console.log("\nGenerated Artifacts:");
    console.dir(response.artifacts, { depth: null });

    if (response.error) {
      console.error("Agent Error:", response.error);
    }

    if (response.pending_inputs?.length) {
      console.log("Agent requires additional input:", response.pending_inputs);
    }

  } catch (error) {
    console.error("\nFal Agent Connection Failed:");
    console.error(error.message);
  }
}

testAgent();
