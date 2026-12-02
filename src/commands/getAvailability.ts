import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import { BotCommand } from "../lib/types.js";

export const hello: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("Get Availability")
    .setDescription("Get the time that a user is available at"),
  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.reply(`Hello, ${interaction.user.username}! 👋`);
  },
};
