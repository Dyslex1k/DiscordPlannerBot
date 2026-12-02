import {
  ChatInputCommandInteraction,
  LabelBuilder,
  ModalBuilder,
  ModalSubmitInteraction,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import {
  closeAvailabilityDatabase,
  openAvailabilityDatabase,
  saveAvailability,
  saveUtcOffset,
} from "../lib/availabilityDatabase.js";
import {
  formatUtcOffset,
  getDatesUntilDecember13,
  normalizeTime,
} from "../lib/timezone.js";
import { BotCommand } from "../lib/types.js";

const selectionTimeoutMs = 120_000;
type AvailabilityInteraction = ChatInputCommandInteraction | ModalSubmitInteraction;

export const setAvailability: BotCommand = {
  data: new SlashCommandBuilder()
    .setName("set-availability")
    .setDescription("Set a time range when you are available")
    .addIntegerOption((option) =>
      option
        .setName("utc-offset")
        .setDescription("Required whole-hour UTC offset (-12 to +14)")
        .setMinValue(-12)
        .setMaxValue(14)
        .setRequired(true),
    ),
  async execute(interaction) {
    let responseInteraction: AvailabilityInteraction = interaction;

    try {
      const utcOffset = interaction.options.getInteger("utc-offset", true);
      if (utcOffset < -12 || utcOffset > 14) {
        await interaction.reply({
          content: "UTC offset must be a whole-hour offset from UTC-12 through UTC+14.",
          ephemeral: true,
        });
        return;
      }

      const database = openAvailabilityDatabase();
      try {
        saveUtcOffset(database, interaction.user.id, utcOffset);
        if (getDatesUntilDecember13(utcOffset).length === 0) {
          await interaction.reply({
            content: noDatesRemainingMessage(utcOffset),
            ephemeral: true,
          });
          return;
        }
        const timeRangeSubmit = await showAvailabilityModal(interaction, interaction.user.id, utcOffset);
        responseInteraction = timeRangeSubmit;
        await saveSubmittedAvailability(database, timeRangeSubmit, interaction.user.id, utcOffset);
      } finally {
        closeAvailabilityDatabase(database);
      }
    } catch (error) {
      console.error("Failed to set availability:", error);
      const content = "I couldn't save your availability. Please try `/set-availability` again.";
      if (responseInteraction.replied || responseInteraction.deferred) {
        await responseInteraction.followUp({ content, ephemeral: true });
      } else {
        await responseInteraction.reply({ content, ephemeral: true });
      }
    }
  },
};

async function showAvailabilityModal(
  interaction: ChatInputCommandInteraction,
  discordId: string,
  utcOffsetHours: number,
): Promise<ModalSubmitInteraction> {
  const dateMenu = new StringSelectMenuBuilder()
    .setCustomId("availability-date")
    .setPlaceholder("Choose a date")
    .addOptions(
      getDatesUntilDecember13(utcOffsetHours).map((date) => ({
        label: date.label,
        value: date.value,
      })),
    );
  const startTime = new TextInputBuilder()
    .setCustomId("start-time")
    .setPlaceholder("07:00")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(5);
  const endTime = new TextInputBuilder()
    .setCustomId("end-time")
    .setPlaceholder("19:00")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(5);
  const modal = new ModalBuilder()
    .setCustomId("set-availability-time-range")
    .setTitle("Set your availability")
    .addLabelComponents(
      new LabelBuilder()
        .setLabel("Date (through December 13)")
        .setStringSelectMenuComponent(dateMenu),
      new LabelBuilder()
        .setLabel("Start time (24-hour HH:MM)")
        .setTextInputComponent(startTime),
      new LabelBuilder()
        .setLabel("End time (Max 23:59)(24-hour HH:MM)")
        .setTextInputComponent(endTime),
    );

  await interaction.showModal(modal);
  return interaction.awaitModalSubmit({
    filter: (submit) =>
      submit.customId === "set-availability-time-range" &&
      submit.user.id === discordId,
    time: selectionTimeoutMs,
  });
}

function noDatesRemainingMessage(utcOffsetHours: number): string {
  return `There are no selectable dates remaining through December 13 (${formatUtcOffset(utcOffsetHours)}).`;
}

async function saveSubmittedAvailability(
  database: ReturnType<typeof openAvailabilityDatabase>,
  interaction: ModalSubmitInteraction,
  discordId: string,
  utcOffsetHours: number,
): Promise<void> {
  const selectedDates = interaction.fields.getStringSelectValues("availability-date");
  const date = selectedDates[0];
  const startTime = normalizeTime(interaction.fields.getTextInputValue("start-time"));
  const endTime = normalizeTime(interaction.fields.getTextInputValue("end-time"));

  if (!date || !startTime || !endTime || startTime >= endTime) {
    await interaction.reply({
      content: "Choose a date and enter valid 24-hour times, with the end later than the start (for example, `07:00` to `19:00`). Run `/set-availability` to try again.",
      ephemeral: true,
    });
    return;
  }

  saveAvailability(database, {
    discordId,
    date,
    startTime,
    endTime,
    utcOffsetHours,
  });
  await interaction.reply({
    content: `Saved your availability for ${date}, ${startTime} to ${endTime} (${formatUtcOffset(utcOffsetHours)}).`,
    ephemeral: true,
  });
}
