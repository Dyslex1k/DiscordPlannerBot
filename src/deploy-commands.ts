import "dotenv/config";
import { REST, Routes } from "discord.js";
import { getAvailability } from "./commands/getAvailability.js";
import { ping } from "./commands/ping.js";
import { setAvailability } from "./commands/setAvailability.js";

const commands = [
  ping.data.toJSON(),
  setAvailability.data.toJSON(),
  getAvailability.data.toJSON(),
];
const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN!);

(async () => {
  try {
    console.log("Started refreshing application (/) commands.");
    await rest.put(
      Routes.applicationCommands(process.env.DISCORD_CLIENT_ID!),
      { body: commands }
    );
    console.log("Successfully reloaded application (/) commands.");
  } catch (error) {
    console.error(error);
  }
})();