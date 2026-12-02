import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand } from "../lib/types.js";

export const hello: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("Set Availability")
    .setDescription("set the time that you are available at"),
  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.reply(`Hello, ${interaction.user.username}! 👋`);
  },
};
