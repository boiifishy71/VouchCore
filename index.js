const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

const fs = require("fs");

// ================= CONFIG =================
const TOKEN = "MTQ5NTExMTk2NTY3MTAzNTAyMQ.GKlUYy.HMI5W0vmj4B1tJfTLbDW-eGlXPxjLURcEVJTJg";
const CLIENT_ID = "1495111965671035021";

// ================= CLIENT =================
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// ================= DATABASE =================
let users = {};
if (fs.existsSync("./credit.json")) {
  users = JSON.parse(fs.readFileSync("./credit.json", "utf8"));
}

function save() {
  fs.writeFileSync("./credit.json", JSON.stringify(users, null, 2));
}

// ================= STATS =================
let stats = {
  totalReps: 0,
  totalDisputes: 0,
  activeUsers: new Set()
};

// ================= HELPERS =================
function ensureUser(id) {
  if (!users[id]) {
    users[id] = {
      credit: 500,
      wins: 0,
      disputes: 0,
      logs: []
    };
  } else {
    if (!users[id].logs) users[id].logs = [];
  }
}

function getTier(c) {
  if (c >= 800) return "Elite";
  if (c >= 650) return "Trusted";
  if (c >= 400) return "Normal";
  return "High Risk";
}

// ================= COMMANDS =================
const commands = [
  new SlashCommandBuilder()
    .setName("rep")
    .setDescription("Approve a successful deal")
    .addUserOption(opt =>
      opt.setName("user").setDescription("User").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("dispute")
    .setDescription("Flag a failed deal")
    .addUserOption(opt =>
      opt.setName("user").setDescription("User").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("credit")
    .setDescription("Check credit score")
    .addUserOption(opt =>
      opt.setName("user").setDescription("User").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("analytics")
    .setDescription("View system analytics")
].map(c => c.toJSON());

// ================= REGISTER COMMANDS =================
const rest = new REST({ version: "10" }).setToken(TOKEN);

(async () => {
  await rest.put(Routes.applicationCommands(CLIENT_ID), {
    body: commands
  });

  console.log("Slash commands registered.");
})();

// ================= READY =================
client.once("clientReady", () => {
  console.log(`Logged in as ${client.user.tag}`);
});

// ================= MAIN LOGIC =================
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const user = interaction.options.getUser("user");

  // ---------- REP ----------
  if (interaction.commandName === "rep") {
    ensureUser(user.id);
    const data = users[user.id];

    const gain = 10;

    data.credit += gain;
    data.wins++;

    data.logs.push({
      type: "REP",
      change: gain,
      from: interaction.user.id,
      time: Date.now()
    });

    stats.totalReps++;
    stats.activeUsers.add(interaction.user.id);

    save();

    return interaction.reply(
      `✅ Rep recorded for ${user.username}\nCredit +${gain}\nScore: ${data.credit} (${getTier(data.credit)})`
    );
  }

  // ---------- DISPUTE ----------
  if (interaction.commandName === "dispute") {
    ensureUser(user.id);
    const data = users[user.id];

    const loss = 25;

    data.credit -= loss;
    if (data.credit < 0) data.credit = 0;

    data.disputes++;

    data.logs.push({
      type: "DISPUTE",
      change: -loss,
      from: interaction.user.id,
      time: Date.now()
    });

    stats.totalDisputes++;
    stats.activeUsers.add(interaction.user.id);

    save();

    return interaction.reply(
      `⚠ Dispute recorded for ${user.username}\nCredit -${loss}\nScore: ${data.credit} (${getTier(data.credit)})`
    );
  }

  // ---------- CREDIT ----------
  if (interaction.commandName === "credit") {
    ensureUser(user.id);
    const data = users[user.id];

    return interaction.reply(
`📊 Credit Report for ${user.username}

Credit: ${data.credit}
Tier: ${getTier(data.credit)}
Wins: ${data.wins}
Disputes: ${data.disputes}`
    );
  }

  // ---------- ANALYTICS ----------
  if (interaction.commandName === "analytics") {
    const all = Object.values(users).map(u => u.credit);

    const dist = {
      highRisk: all.filter(c => c < 400).length,
      normal: all.filter(c => c >= 400 && c < 650).length,
      trusted: all.filter(c => c >= 650 && c < 800).length,
      elite: all.filter(c => c >= 800).length
    };

    return interaction.reply(
`📊 System Analytics

Reps: ${stats.totalReps}
Disputes: ${stats.totalDisputes}
Active Users: ${stats.activeUsers.size}

Credit Distribution:
High Risk: ${dist.highRisk}
Normal: ${dist.normal}
Trusted: ${dist.trusted}
Elite: ${dist.elite}`
    );
  }
});

// ================= LOGIN =================
client.login(TOKEN);