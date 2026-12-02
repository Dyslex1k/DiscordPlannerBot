import { ChatInputCommandInteraction, SlashCommandBuilder } from "discord.js";
import {
  closeAvailabilityDatabase,
  getAvailabilityForDate,
  getAvailabilityForDateRange,
  getUtcOffset,
  openAvailabilityDatabase,
} from "../lib/availabilityDatabase.js";
import { formatUtcOffset, getDatesUntilDecember13 } from "../lib/timezone.js";
import { BotCommand } from "../lib/types.js";

const availabilityDateChoices = getDatesUntilDecember13(0).slice(0, 25);

export const getAvailability: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("get-availability")
    .setDescription("Check a server member's availability on a date")
    .addUserOption((option) =>
      option
        .setName("user")
        .setDescription("Server member whose availability to check")
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName("date")
        .setDescription("Optional date to check; omit to see upcoming availability")
        .setRequired(false)
        .addChoices(
          ...availabilityDateChoices.map((date) => ({
            name: date.label,
            value: date.value,
          })),
        ),
    ),
  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) {
      await interaction.reply({
        content: "Use `/get-availability` in a server to select a member.",
        ephemeral: true,
      });
      return;
    }

    const user = interaction.options.getUser("user", true);
    const date = interaction.options.getString("date");
    try {
      const database = openAvailabilityDatabase();
      try {
        if (date) {
          if (!availabilityDateChoices.some((option) => option.value === date)) {
            await interaction.reply({
              content: "Choose a date from the dropdown through December 13.",
              ephemeral: true,
            });
            return;
          }

          const entries = getAvailabilityForDate(database, user.id, date);
          await interaction.reply({
            content: entries.length
              ? `**Availability for ${user.username} on ${date}**\n${entries.map(formatEntry).join("\n")}`
              : `No availability is saved for ${user.username} on ${date}.`,
            ephemeral: true,
          });
          return;
        }

        const utcOffset = getUtcOffset(database, user.id) ?? 0;
        const dates = getDatesUntilDecember13(utcOffset);
        if (dates.length === 0) {
          await interaction.reply({
            content: `There are no upcoming dates through December 13 for ${user.username}.`,
            ephemeral: true,
          });
          return;
        }

        const entries = getAvailabilityForDateRange(
          database,
          user.id,
          dates[0].value,
          dates[dates.length - 1].value,
        );
        const entriesByDate = new Map<string, typeof entries>();
        for (const entry of entries) {
          const sameDateEntries = entriesByDate.get(entry.availability_date) ?? [];
          sameDateEntries.push(entry);
          entriesByDate.set(entry.availability_date, sameDateEntries);
        }

        const lines = [`**Upcoming availability for ${user.username}**`];
        for (const day of dates) {
          const dayEntries = entriesByDate.get(day.value) ?? [];
          lines.push(
            `\n**${day.label}**`,
            ...(dayEntries.length ? dayEntries.map(formatEntry) : ["- No availability saved"]),
          );
        }

        const messages = splitMessages(lines);
        await interaction.reply({ content: messages[0], ephemeral: true });
        for (const message of messages.slice(1)) {
          await interaction.followUp({ content: message, ephemeral: true });
        }
      } finally {
        closeAvailabilityDatabase(database);
      }
    } catch (error) {
      console.error("Failed to get availability:", error);
      const content = "I couldn't retrieve availability. Please try `/get-availability` again.";
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({ content, ephemeral: true });
      } else {
        await interaction.reply({ content, ephemeral: true });
      }
    }
  },
};

function formatEntry(entry: ReturnType<typeof getAvailabilityForDate>[number]): string {
  if (entry.start_time && entry.end_time && entry.utc_offset_hours !== null) {
    return `- ${entry.start_time} to ${entry.end_time} (${formatUtcOffset(entry.utc_offset_hours)})`;
  }
  if (entry.availability_time) {
    return `- ${entry.availability_time}${entry.timezone ? ` (${entry.timezone})` : ""} (older entry)`;
  }
  return "- An availability entry exists, but its time range is incomplete.";
}

function splitMessages(lines: string[], maxLength = 1_900): string[] {
  const messages: string[] = [];
  let current = "";
  for (const line of lines) {
    const next = current ? `${current}\n${line}` : line;
    if (next.length > maxLength && current) {
      messages.push(current);
      current = line;
    } else {
      current = next;
    }
  }
  if (current) messages.push(current);
  return messages;
}
