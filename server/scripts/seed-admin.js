import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { UserModel } from '../src/models/user.model.js';
import { hashPassword } from '../src/utils/auth.js';

// Resolve directory of this script to load server/.env reliably regardless of where npm/node is invoked
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverEnvPath = path.resolve(__dirname, '../.env');

dotenv.config({ path: serverEnvPath });
// Also load root .env as fallback if present
dotenv.config();

const seedAdminSchema = z.object({
  email: z
    .string({ required_error: 'ADMIN_EMAIL environment variable is required' })
    .trim()
    .email('Invalid ADMIN_EMAIL address format')
    .toLowerCase(),
  password: z
    .string({
      required_error: 'ADMIN_PASSWORD environment variable is required',
    })
    .min(10, 'ADMIN_PASSWORD must be at least 10 characters for admin accounts')
    .max(128, 'ADMIN_PASSWORD too long'),
  name: z.string().trim().min(2).default('Tutomanthra Admin'),
});

/**
 * Cleanly format error messages or stacks without leaking sensitive information (passwords, connection credentials).
 *
 * @param {Error|unknown} err
 * @returns {string}
 */
function formatSafeError(err) {
  if (!err) return 'Unknown error occurred.';

  const rawMessage =
    err instanceof Error ? err.stack || err.message : String(err);

  // Redact any database connection strings or URI patterns containing credentials
  const sanitized = rawMessage
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://[REDACTED_AUTH]@')
    .replace(
      /(password|ADMIN_PASSWORD|secret|token)=["']?[^"'\s\n]+["']?/gi,
      '$1=[REDACTED]',
    );

  return sanitized;
}

/**
 * Standalone CLI script to securely bootstrap the initial Administrator account.
 */
export async function seedAdmin(env = process.env) {
  console.log('=== Tutomanthra First-Admin Bootstrap CLI ===');

  // 1. Validate environment variables
  const validation = seedAdminSchema.safeParse({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    name: env.ADMIN_NAME || 'Tutomanthra Admin',
  });

  if (!validation.success) {
    // In Zod (v3/v4), validation issues are stored on validation.error.issues
    const issues = validation.error.issues || validation.error.errors || [];
    const errorDetails =
      issues.length > 0
        ? issues
            .map((e) => ` - [${e.path.join('.') || 'input'}]: ${e.message}`)
            .join('\n')
        : ` - ${validation.error.message}`;
    throw new Error(`Validation failed for bootstrap input:\n${errorDetails}`);
  }

  const { email, password, name } = validation.data;

  // 2. Connect to database
  await connectDatabase();

  try {
    // 3. Verify if ANY admin already exists in the system
    const existingAdmin = await UserModel.findOne({ role: 'admin' });
    if (existingAdmin) {
      throw new Error(
        'Bootstrap refused: An administrator account already exists. For security reasons, the bootstrap command cannot overwrite or create duplicate administrators.',
      );
    }

    // 4. Verify email uniqueness across all user roles
    const existingEmail = await UserModel.findOne({ email });
    if (existingEmail) {
      throw new Error(
        `Bootstrap refused: An account with email "${email}" already exists.`,
      );
    }

    // 5. Hash password with bcrypt cost 12
    const passwordHash = await hashPassword(password);

    // 6. Create admin record
    const adminUser = new UserModel({
      email,
      passwordHash,
      name,
      role: 'admin',
      isActive: true,
      tokenVersion: 0,
    });

    await adminUser.save();
    console.log(
      `✔ Administrator account created successfully: "${email}" (ID: ${adminUser._id}).`,
    );
    return adminUser;
  } finally {
    // 7. Cleanly disconnect from database
    await disconnectDatabase();
  }
}

// Direct CLI invocation
if (process.argv[1]?.endsWith('seed-admin.js')) {
  seedAdmin()
    .then(() => {
      console.log('Bootstrap finished cleanly.');
      process.exit(0);
    })
    .catch((err) => {
      console.error(`Bootstrap error:\n${formatSafeError(err)}`);
      process.exit(1);
    });
}
