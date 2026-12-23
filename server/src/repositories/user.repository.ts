import {
  UserEntity,
  UserId,
  UserProfile,
  UserProfilePicture,
} from '../schemas/user.schema.ts';
import { query } from '../utils/database.ts';

interface Database {
  query: typeof query;
}

export class User {
  private readonly db: Database;

  constructor(db = { query }) {
    this.db = db;
  }

  createUsersTable = async (): Promise<void> => {
    await this.db.query(
      `CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(30) NOT NULL UNIQUE,
        hashed_password TEXT NOT NULL,
        profile_picture TEXT DEFAULT NULL
      )`,
      [],
    );
  };

  insertUser = async (
    username: string,
    hashedPassword: string,
  ): Promise<UserProfile> => {
    const result = await this.db.query<UserProfile>(
      `
        INSERT INTO users (username, hashed_password)
        VALUES ($1, $2)
        RETURNING id, username, profile_picture
      `,
      [username, hashedPassword],
    );

    return result.rows[0];
  };

  getUserById = async (userId: number): Promise<UserProfile> => {
    const result = await this.db.query<UserProfile>(
      'SELECT id, username, profile_picture FROM users WHERE id = $1',
      [userId],
    );

    return result.rows[0];
  };

  getUserByUsername = async (username: string): Promise<UserEntity> => {
    const result = await this.db.query<UserEntity>(
      'SELECT * FROM users WHERE username = $1',
      [username],
    );

    return result.rows[0];
  };

  getUserId = async (username: string): Promise<UserId> => {
    const result = await query<UserId>(
      'SELECT id FROM users WHERE username = $1',
      [username],
    );

    return result.rows[0];
  };

  getUserProfilePicture = async (
    userId: number,
  ): Promise<UserProfilePicture> => {
    const result = await query<UserProfilePicture>(
      'SELECT profile_picture FROM users WHERE id = $1',
      [userId],
    );

    return result.rows[0];
  };

  updateUserUsername = async (
    username: string,
    userId: number,
  ): Promise<void> => {
    await this.db.query('UPDATE users SET username = $1 WHERE id = $2', [
      username,
      userId,
    ]);
  };

  updateUserProfilePicture = async (
    fileName: string,
    userId: number,
  ): Promise<void> => {
    await this.db.query('UPDATE users SET profile_picture = $1 WHERE id = $2', [
      fileName,
      userId,
    ]);
  };
}
