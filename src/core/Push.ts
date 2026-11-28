import fs from "node:fs";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getMessaging, Messaging } from "firebase-admin/messaging";
import type mysql from "mysql2/promise";

// undefined = aún no se intentó; null = Firebase no está configurado (los push se omiten)
let messaging: Messaging | null | undefined;

function getFirebaseMessaging(): Messaging | null {
  if (messaging !== undefined) return messaging;

  const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (!keyPath) {
    console.warn("FIREBASE_SERVICE_ACCOUNT_PATH no está definido: los push están desactivados");
    return (messaging = null);
  }

  try {
    const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    if (getApps().length === 0) {
      initializeApp({ credential: cert(serviceAccount) });
    }
    return (messaging = getMessaging());
  } catch (error) {
    console.error("No se pudo iniciar Firebase (revisa la ruta y el contenido de la llave):", error);
    return (messaging = null);
  }
}

const DEAD_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

/**
 * Avisa a los teléfonos de un paciente que algo cambió: reciben un push de datos,
 * sincronizan y programan sus alarmas. Nunca lanza errores: si Firebase falla,
 * el teléfono sigue sincronizando al abrir la app y cada ~15 min.
 */
export class PushNotifier {
  constructor(private readonly db: mysql.Pool) {}

  async tokensOf(patientId: string): Promise<string[]> {
    try {
      const [rows] = await this.db.execute<mysql.RowDataPacket[]>(
        `SELECT fcm_token FROM patient_devices WHERE patient_id = ? AND fcm_token IS NOT NULL`,
        [patientId]
      );
      return rows.map((row) => String(row.fcm_token));
    } catch (error) {
      console.error("PushNotifier.tokensOf:", error);
      return [];
    }
  }

  async notifyPatient(patientId: string): Promise<void> {
    await this.sendSync(await this.tokensOf(patientId));
  }

  async sendSync(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    const fcm = getFirebaseMessaging();
    if (!fcm) return;

    try {
      const response = await fcm.sendEachForMulticast({
        tokens,
        // Solo "data": llega a la app aunque esté cerrada y ella decide qué mostrar
        data: { type: "sync" },
        android: { priority: "high" },
      });

      const dead = tokens.filter((_, i) => {
        const code = response.responses[i]?.error?.code;
        return code !== undefined && DEAD_TOKEN_CODES.has(code);
      });
      if (dead.length > 0) {
        await this.db.query(`UPDATE patient_devices SET fcm_token = NULL WHERE fcm_token IN (?)`, [dead]);
      }
    } catch (error) {
      console.error("PushNotifier.sendSync:", error);
    }
  }
}
