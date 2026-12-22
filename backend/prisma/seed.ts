import { PrismaClient, UserRole } from '@prisma/client';
import dotenv from 'dotenv';
import { hashPassword } from '../src/lib/password';

dotenv.config();

const prisma = new PrismaClient();

const INDIA_PLAYERS = [
  { id: 'ind-1', name: 'Rohit Sharma', shortName: 'R. Sharma', role: 'BATTER', battingOrder: 1 },
  { id: 'ind-2', name: 'Shubman Gill', shortName: 'S. Gill', role: 'BATTER', battingOrder: 2 },
  { id: 'ind-3', name: 'Virat Kohli', shortName: 'V. Kohli', role: 'BATTER', battingOrder: 3 },
  { id: 'ind-4', name: 'Suryakumar Yadav', shortName: 'S. Yadav', role: 'BATTER', battingOrder: 4 },
  { id: 'ind-5', name: 'Rishabh Pant', shortName: 'R. Pant', role: 'WICKET_KEEPER', battingOrder: 5 },
  { id: 'ind-6', name: 'Hardik Pandya', shortName: 'H. Pandya', role: 'ALL_ROUNDER', battingOrder: 6, bowlingStyle: 'Right-arm fast-medium' },
  { id: 'ind-7', name: 'Ravindra Jadeja', shortName: 'R. Jadeja', role: 'ALL_ROUNDER', battingOrder: 7, bowlingStyle: 'Left-arm orthodox' },
  { id: 'ind-8', name: 'Axar Patel', shortName: 'A. Patel', role: 'ALL_ROUNDER', battingOrder: 8, bowlingStyle: 'Left-arm orthodox' },
  { id: 'ind-9', name: 'Kuldeep Yadav', shortName: 'K. Yadav', role: 'BOWLER', battingOrder: 9, bowlingStyle: 'Left-arm wrist spin' },
  { id: 'ind-10', name: 'Jasprit Bumrah', shortName: 'J. Bumrah', role: 'BOWLER', battingOrder: 10, bowlingStyle: 'Right-arm fast' },
  { id: 'ind-11', name: 'Arshdeep Singh', shortName: 'A. Singh', role: 'BOWLER', battingOrder: 11, bowlingStyle: 'Left-arm fast-medium' },
];

const AUSTRALIA_PLAYERS = [
  { id: 'aus-1', name: 'Travis Head', shortName: 'T. Head', role: 'BATTER', battingOrder: 1 },
  { id: 'aus-2', name: 'Mitchell Marsh', shortName: 'M. Marsh', role: 'ALL_ROUNDER', battingOrder: 2, bowlingStyle: 'Right-arm medium' },
  { id: 'aus-3', name: 'Steve Smith', shortName: 'S. Smith', role: 'BATTER', battingOrder: 3 },
  { id: 'aus-4', name: 'Glenn Maxwell', shortName: 'G. Maxwell', role: 'ALL_ROUNDER', battingOrder: 4, bowlingStyle: 'Right-arm off spin' },
  { id: 'aus-5', name: 'Marcus Stoinis', shortName: 'M. Stoinis', role: 'ALL_ROUNDER', battingOrder: 5, bowlingStyle: 'Right-arm medium' },
  { id: 'aus-6', name: 'Josh Inglis', shortName: 'J. Inglis', role: 'WICKET_KEEPER', battingOrder: 6 },
  { id: 'aus-7', name: 'Tim David', shortName: 'T. David', role: 'BATTER', battingOrder: 7 },
  { id: 'aus-8', name: 'Pat Cummins', shortName: 'P. Cummins', role: 'BOWLER', battingOrder: 8, bowlingStyle: 'Right-arm fast' },
  { id: 'aus-9', name: 'Mitchell Starc', shortName: 'M. Starc', role: 'BOWLER', battingOrder: 9, bowlingStyle: 'Left-arm fast' },
  { id: 'aus-10', name: 'Adam Zampa', shortName: 'A. Zampa', role: 'BOWLER', battingOrder: 10, bowlingStyle: 'Right-arm leg spin' },
  { id: 'aus-11', name: 'Josh Hazlewood', shortName: 'J. Hazlewood', role: 'BOWLER', battingOrder: 11, bowlingStyle: 'Right-arm fast-medium' },
];

const ENGLAND_PLAYERS = [
  { id: 'eng-1', name: 'Jos Buttler', shortName: 'J. Buttler', role: 'WICKET_KEEPER', battingOrder: 1 },
  { id: 'eng-2', name: 'Phil Salt', shortName: 'P. Salt', role: 'BATTER', battingOrder: 2 },
  { id: 'eng-3', name: 'Harry Brook', shortName: 'H. Brook', role: 'BATTER', battingOrder: 3 },
  { id: 'eng-4', name: 'Ben Duckett', shortName: 'B. Duckett', role: 'BATTER', battingOrder: 4 },
  { id: 'eng-5', name: 'Liam Livingstone', shortName: 'L. Livingstone', role: 'ALL_ROUNDER', battingOrder: 5, bowlingStyle: 'Right-arm spin' },
  { id: 'eng-6', name: 'Sam Curran', shortName: 'S. Curran', role: 'ALL_ROUNDER', battingOrder: 6, bowlingStyle: 'Left-arm medium-fast' },
  { id: 'eng-7', name: 'Jofra Archer', shortName: 'J. Archer', role: 'BOWLER', battingOrder: 7, bowlingStyle: 'Right-arm fast' },
  { id: 'eng-8', name: 'Adil Rashid', shortName: 'A. Rashid', role: 'BOWLER', battingOrder: 8, bowlingStyle: 'Right-arm leg spin' },
  { id: 'eng-9', name: 'Mark Wood', shortName: 'M. Wood', role: 'BOWLER', battingOrder: 9, bowlingStyle: 'Right-arm fast' },
  { id: 'eng-10', name: 'Reece Topley', shortName: 'R. Topley', role: 'BOWLER', battingOrder: 10, bowlingStyle: 'Left-arm fast-medium' },
  { id: 'eng-11', name: 'Will Jacks', shortName: 'W. Jacks', role: 'ALL_ROUNDER', battingOrder: 11, bowlingStyle: 'Right-arm off spin' },
];

const SA_PLAYERS = [
  { id: 'sa-1', name: 'Quinton de Kock', shortName: 'Q. de Kock', role: 'WICKET_KEEPER', battingOrder: 1 },
  { id: 'sa-2', name: 'Aiden Markram', shortName: 'A. Markram', role: 'BATTER', battingOrder: 2 },
  { id: 'sa-3', name: 'Heinrich Klaasen', shortName: 'H. Klaasen', role: 'BATTER', battingOrder: 3 },
  { id: 'sa-4', name: 'David Miller', shortName: 'D. Miller', role: 'BATTER', battingOrder: 4 },
  { id: 'sa-5', name: 'Tristan Stubbs', shortName: 'T. Stubbs', role: 'BATTER', battingOrder: 5 },
  { id: 'sa-6', name: 'Marco Jansen', shortName: 'M. Jansen', role: 'ALL_ROUNDER', battingOrder: 6, bowlingStyle: 'Left-arm fast' },
  { id: 'sa-7', name: 'Keshav Maharaj', shortName: 'K. Maharaj', role: 'BOWLER', battingOrder: 7, bowlingStyle: 'Left-arm orthodox' },
  { id: 'sa-8', name: 'Kagiso Rabada', shortName: 'K. Rabada', role: 'BOWLER', battingOrder: 8, bowlingStyle: 'Right-arm fast' },
  { id: 'sa-9', name: 'Anrich Nortje', shortName: 'A. Nortje', role: 'BOWLER', battingOrder: 9, bowlingStyle: 'Right-arm fast' },
  { id: 'sa-10', name: 'Tabraiz Shamsi', shortName: 'T. Shamsi', role: 'BOWLER', battingOrder: 10, bowlingStyle: 'Left-arm wrist spin' },
  { id: 'sa-11', name: 'Gerald Coetzee', shortName: 'G. Coetzee', role: 'BOWLER', battingOrder: 11, bowlingStyle: 'Right-arm fast' },
];

async function seedTeam(
  team: { id: string; name: string; shortName: string; primaryColor: string; secondaryColor: string; logoEmoji: string },
  players: Array<{ id: string; name: string; shortName: string; role: string; battingOrder: number; bowlingStyle?: string }>,
) {
  await prisma.team.upsert({
    where: { id: team.id },
    update: team,
    create: team,
  });

  for (const p of players) {
    await prisma.player.upsert({
      where: { id: p.id },
      update: { ...p, teamId: team.id },
      create: { ...p, teamId: team.id },
    });
  }
}

export async function runSeed() {
  console.log('Seeding Krikbuzz Live database...');

  // 1. Teams & Squads
  await seedTeam(
    { id: 'team-ind', name: 'India', shortName: 'IND', primaryColor: '#1E40AF', secondaryColor: '#38BDF8', logoEmoji: 'IND' },
    INDIA_PLAYERS,
  );
  await seedTeam(
    { id: 'team-aus', name: 'Australia', shortName: 'AUS', primaryColor: '#CA8A04', secondaryColor: '#16A34A', logoEmoji: 'AUS' },
    AUSTRALIA_PLAYERS,
  );
  await seedTeam(
    { id: 'team-eng', name: 'England', shortName: 'ENG', primaryColor: '#1D4ED8', secondaryColor: '#DC2626', logoEmoji: 'ENG' },
    ENGLAND_PLAYERS,
  );
  await seedTeam(
    { id: 'team-sa', name: 'South Africa', shortName: 'SA', primaryColor: '#15803D', secondaryColor: '#EAB308', logoEmoji: 'SA' },
    SA_PLAYERS,
  );

  // 2. Demo accounts (development-only defaults, configurable via env)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminPassword123!';
  const adminName = process.env.SEED_ADMIN_NAME || 'Match Admin';

  const fanEmail = (process.env.SEED_FAN_EMAIL || 'fan@krikbuzz.live').toLowerCase();
  const fanPassword = process.env.SEED_FAN_PASSWORD || 'FanPassword123!';
  const fanName = process.env.SEED_FAN_NAME || 'Rohit Fan';

  const adminHash = await hashPassword(adminPassword);
  const fanHash = await hashPassword(fanPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: UserRole.ADMIN },
    create: { email: adminEmail, name: adminName, passwordHash: adminHash, role: UserRole.ADMIN },
  });

  await prisma.user.upsert({
    where: { email: fanEmail },
    update: { name: fanName, role: UserRole.FAN },
    create: { email: fanEmail, name: fanName, passwordHash: fanHash, role: UserRole.FAN },
  });

  // 3. Required always-live demo match (id MUST be "demo")
  const oversPerInnings = Number(process.env.SIMULATOR_OVERS_PER_INNINGS || 20);
  const demoMatchId = process.env.DEMO_MATCH_ID || 'demo';

  const existingDemo = await prisma.match.findUnique({ where: { id: demoMatchId } });
  if (!existingDemo) {
    await prisma.match.create({
      data: {
        id: demoMatchId,
        title: 'India vs Australia',
        subtitle: 'Krikbuzz Live Demo T20 · Always-On Simulation',
        venue: 'M. Chinnaswamy Stadium, Bengaluru',
        format: 'T20',
        oversPerInnings,
        status: 'LIVE',
        teamAId: 'team-ind',
        teamBId: 'team-aus',
        tossWinnerId: 'team-ind',
        tossDecision: 'bat',
        currentCycle: 1,
        currentInningsNumber: 1,
        nextSeq: 0,
        simulatorEnabled: true,
        isFeatured: true,
        startedAt: new Date(),
      },
    });
  }

  // Ensure initial innings records exist for the current cycle of demo match
  const demoMatch = await prisma.match.findUniqueOrThrow({ where: { id: demoMatchId } });
  await prisma.innings.upsert({
    where: {
      matchId_cycle_number: { matchId: demoMatch.id, cycle: demoMatch.currentCycle, number: 1 },
    },
    update: {},
    create: {
      matchId: demoMatch.id,
      cycle: demoMatch.currentCycle,
      number: 1,
      battingTeamId: 'team-ind',
      bowlingTeamId: 'team-aus',
      status: 'IN_PROGRESS',
      startedAt: new Date(),
    },
  });

  await prisma.innings.upsert({
    where: {
      matchId_cycle_number: { matchId: demoMatch.id, cycle: demoMatch.currentCycle, number: 2 },
    },
    update: {},
    create: {
      matchId: demoMatch.id,
      cycle: demoMatch.currentCycle,
      number: 2,
      battingTeamId: 'team-aus',
      bowlingTeamId: 'team-ind',
      status: 'NOT_STARTED',
    },
  });

  // 4. Secondary upcoming showcase match (not auto-simulated)
  await prisma.match.upsert({
    where: { id: 'eng-vs-sa-t20' },
    update: {},
    create: {
      id: 'eng-vs-sa-t20',
      title: 'England vs South Africa',
      subtitle: 'Champions T20 Series · 2nd Match',
      venue: 'Wankhede Stadium, Mumbai',
      format: 'T20',
      oversPerInnings: 20,
      status: 'UPCOMING',
      teamAId: 'team-eng',
      teamBId: 'team-sa',
      currentCycle: 1,
      currentInningsNumber: 1,
      nextSeq: 0,
      simulatorEnabled: false,
      isFeatured: false,
      startedAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
    },
  });

  console.log('Seed completed cleanly.');
}

if (require.main === module) {
  runSeed()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
