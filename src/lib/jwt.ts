import fs from "fs";
import jwt from "jsonwebtoken";
import { config } from "./config";

let _privateKey: Buffer | null = null;
let _publicKey: Buffer | null = null;

function getPrivateKey(): Buffer {
  if (!_privateKey) {
    _privateKey = fs.readFileSync(config.JWT_PRIVATE_KEY_PATH);
  }
  return _privateKey;
}

function getPublicKey(): Buffer {
  if (!_publicKey) {
    _publicKey = fs.readFileSync(config.JWT_PUBLIC_KEY_PATH);
  }
  return _publicKey;
}

export interface JwtPayload {
  sub: number;   // user id
  role: string;
  iat?: number;
  exp?: number;
}

export function signAccessToken(payload: Omit<JwtPayload, "iat" | "exp">): string {
  return jwt.sign(payload, getPrivateKey(), {
    algorithm: "RS256",
    expiresIn: config.JWT_ACCESS_TOKEN_TTL,
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, getPublicKey(), { algorithms: ["RS256"] }) as JwtPayload;
}
