// server/index.ts
import express2 from "express";
import path from "path";
import { fileURLToPath } from "url";

// server/app.ts
import express from "express";
import dotenv4 from "dotenv";

// server/api.ts
import { Router } from "express";
import crypto2 from "crypto";

// server/db.ts
import pg from "pg";
import dotenv from "dotenv";
dotenv.config();
var { Pool } = pg;
var connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.warn("\u26A0\uFE0F Attention : DATABASE_URL non d\xE9finie dans l'environnement.");
}
var pool = new Pool({
  connectionString,
  ssl: connectionString && !connectionString.includes("localhost") ? { rejectUnauthorized: false } : { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 3e4,
  connectionTimeoutMillis: 1e4
});
pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client", err);
});
var query = async (text, params) => {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  return res;
};
(async () => {
  try {
    if (connectionString) {
      await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;");
      await pool.query(`
        UPDATE users 
        SET name = COALESCE(NULLIF(TRIM(name), ''), handle, 'Membre')
        WHERE name IS NULL OR name = '';
      `);
      await pool.query("ALTER TABLE debt_settlements ALTER COLUMN id TYPE VARCHAR(255);");
      await pool.query("ALTER TABLE debt_settlements ALTER COLUMN group_id TYPE VARCHAR(255);");
      await pool.query("ALTER TABLE debt_settlements ALTER COLUMN from_user_id TYPE VARCHAR(255);");
      await pool.query("ALTER TABLE debt_settlements ALTER COLUMN to_user_id TYPE VARCHAR(255);");
    }
  } catch {
  }
})();

// server/resend.ts
import { Resend } from "resend";
import dotenv2 from "dotenv";
dotenv2.config();
var apiKey = process.env.RESEND_API_KEY;
var isConfigured = apiKey && apiKey.startsWith("re_") && !apiKey.includes("123456789") && !apiKey.includes("your_resend");
var resend = isConfigured ? new Resend(apiKey) : null;
var DEFAULT_FALLBACK_APP_URL = "https://outlys.fr";
function getConfiguredAppBaseUrl() {
  const raw = (process.env.APP_URL || "").trim();
  if (!raw) return DEFAULT_FALLBACK_APP_URL;
  const normalized = raw.replace(/\/+$/, "");
  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }
  return `https://${normalized}`;
}
function sanitizeEmailUrl(input) {
  const configuredBase = getConfiguredAppBaseUrl();
  if (!input) return configuredBase;
  let str = String(input).trim();
  const mdLinkMatch = str.match(/\[.*?\]\((https?:\/\/[^\s\)]+)\)/);
  if (mdLinkMatch && mdLinkMatch[1]) {
    str = mdLinkMatch[1].trim();
  }
  str = str.replace(/[\[\]\(\)\"\'\<\>]/g, "").trim();
  str = str.replace(/https?:\/\/[a-zA-Z0-9-]+\.onrender\.com/gi, configuredBase).replace(/https?:\/\/[a-zA-Z0-9-]+\.render\.com/gi, configuredBase);
  while (/^(https?:\/\/)+https?:\/\//i.test(str)) {
    str = str.replace(/^(https?:\/\/)+/i, "");
  }
  while (str.match(/^(https?:\/\/){2,}/i)) {
    str = str.replace(/^(https?:\/\/)+/i, "https://");
  }
  if (/^http:\/\/([a-z0-9-]+\.)?outlys\.fr/i.test(str)) {
    str = str.replace(/^http:\/\//i, "https://");
  }
  if (/^([a-z0-9-]+\.)?outlys\.fr/i.test(str)) {
    str = `https://${str}`;
  }
  return str;
}
function getCleanAppUrl(requestOriginOverride) {
  const envUrl = process.env.APP_URL ? process.env.APP_URL.trim() : "";
  const sourceUrl = envUrl || (requestOriginOverride ? requestOriginOverride.trim() : "") || DEFAULT_FALLBACK_APP_URL;
  let cleanUrl = sanitizeEmailUrl(sourceUrl);
  if (cleanUrl.includes("localhost") || cleanUrl.includes("127.0.0.1")) {
    return cleanUrl.replace(/\/+$/, "");
  }
  if (!cleanUrl || cleanUrl.includes("onrender") || !cleanUrl.startsWith("http")) {
    cleanUrl = DEFAULT_FALLBACK_APP_URL;
  }
  return cleanUrl.replace(/\/+$/, "");
}
function buildAbsoluteEmailUrl(pathOrUrl, baseOverride) {
  const baseUrl = baseOverride ? getCleanAppUrl(baseOverride) : getCleanAppUrl();
  if (!pathOrUrl || pathOrUrl.trim() === "") {
    return baseUrl;
  }
  const cleaned = sanitizeEmailUrl(pathOrUrl);
  if (cleaned.startsWith("https://") || cleaned.startsWith("http://localhost") || cleaned.startsWith("http://127.0.0.1")) {
    return cleaned;
  }
  if (/^([a-z0-9-]+\.)?outlys\.fr/i.test(cleaned)) {
    return `https://${cleaned}`;
  }
  const cleanPath = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  return `${baseUrl}${cleanPath}`;
}
var emailService = {
  /**
   * Envoi d'un e-mail d'invitation individuel à un groupe ou en ami
   * Charte graphique officielle Outlys & Déblocage total Gmail
   */
  async sendInvitation({ toEmail, senderName, groupName, inviteLink, token }) {
    const subject = groupName ? `Invitation : Rejoignez le groupe "${groupName}" sur Outlys` : `Demande d'ami de ${senderName} sur Outlys`;
    const finalInviteLink = inviteLink ? buildAbsoluteEmailUrl(inviteLink) : token ? buildAbsoluteEmailUrl(`/invite/${token}`) : getCleanAppUrl();
    const invitationHeader = groupName ? `${senderName} vous invite !` : `${senderName} souhaite devenir ami(e) !`;
    const explanationText = groupName ? `Rejoignez le groupe d'escapades <strong>${groupName}</strong> sur <strong>Outlys</strong> pour planifier vos sorties, partager vos frais et \xE9changer vos photos en toute simplicit\xE9.` : `<strong>${senderName}</strong> vous invite \xE0 vous connecter sur <strong>Outlys</strong> pour organiser vos prochaines escapades ensemble.`;
    const buttonLabel = groupName ? "Rejoindre le groupe" : "Accepter l'invitation";
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <!-- Carte centrale beige clair avec coins arrondis et ombre douce -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <!-- Titre Outlys en bordeaux centr\xE9 en haut -->
                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18; letter-spacing: 0.5px;">Outlys</h1>
                  </td>
                </tr>

                <!-- En-t\xEAte d'invitation personnalis\xE9 en gras bordeaux -->
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #5D0D18;">${invitationHeader}</h2>
                  </td>
                </tr>

                <!-- Texte explicatif sobre et a\xE9r\xE9 -->
                <tr>
                  <td align="center" style="padding-bottom: 28px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0;">${explanationText}</p>
                  </td>
                </tr>

                <!-- Bouton d'action pilule bordeaux fonc\xE9 standard HTML table cell -->
                <tr>
                  <td align="center" style="padding-bottom: 28px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; border-collapse: separate;">
                      <tr>
                        <td align="center" style="background-color: #5D0D18; border-radius: 50px; padding: 0;">
                          <a href="${finalInviteLink}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 14px 34px; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: bold; text-decoration: none; border-radius: 50px; background-color: #5D0D18; letter-spacing: 0.3px;">
                            ${buttonLabel}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Pied de page discret -->
                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 20px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Cet e-mail a \xE9t\xE9 envoy\xE9 automatiquement par Outlys.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Email d'invitation envoy\xE9 individuellement \xE0 ${toEmail} pour "${groupName || "Amis"}" de la part de ${senderName} (Lien : ${finalInviteLink})`);
      return { success: true, simulated: true, id: `sim-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`, toEmail };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data, toEmail };
    } catch (error) {
      console.error(`Erreur lors de l'envoi via Resend \xE0 ${toEmail}:`, error);
      return { success: false, error: error.message, toEmail };
    }
  },
  /**
   * Envoi par lot d'invitations : chaque destinataire reçoit un e-mail individuel
   * Confidentialité : strict envoi unitaire par destinataire
   */
  async sendBatchInvitations(invites) {
    if (!invites || invites.length === 0) {
      return { success: true, count: 0, total: 0, results: [] };
    }
    console.log(`[Resend Batch] Envoi individuel de ${invites.length} invitations...`);
    const results = await Promise.all(
      invites.map((invite) => this.sendInvitation(invite))
    );
    const successCount = results.filter((r) => r.success).length;
    return {
      success: successCount > 0 || invites.length === 0,
      count: successCount,
      total: invites.length,
      results
    };
  },
  /**
   * Envoi d'un rappel 24 h avant un événement
   */
  async sendEventReminder({ toEmail, eventTitle, startDateTime, location, gpsUrl }) {
    const formattedDate = new Date(startDateTime).toLocaleString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit"
    });
    const subject = `Rappel Outlys : "${eventTitle}" a lieu demain !`;
    const appUrl = getCleanAppUrl();
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18;">Outlys</h1>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #5D0D18;">Rappel de sortie</h2>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 24px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0 0 10px 0;">Votre sortie <strong>\xAB ${eventTitle} \xBB</strong> a lieu demain !</p>
                    <p style="margin: 0; font-size: 14px; color: #555555;">\u{1F4C5} <strong>${formattedDate}</strong></p>
                    ${location ? `<p style="margin: 8px 0 0 0; font-size: 14px; color: #555555;">\u{1F4CD} <strong>Lieu :</strong> ${location}</p>` : ""}
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; border-collapse: separate;">
                      <tr>
                        <td align="center" style="background-color: #5D0D18; border-radius: 50px; padding: 0;">
                          <a href="${gpsUrl || appUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 14px 34px; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: bold; text-decoration: none; border-radius: 50px; background-color: #5D0D18;">
                            ${gpsUrl ? "Voir l'itin\xE9raire GPS" : "Ouvrir Outlys"}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 20px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Cet e-mail a \xE9t\xE9 envoy\xE9 automatiquement par Outlys.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Rappel d'\xE9v\xE9nement envoy\xE9 \xE0 ${toEmail} pour "${eventTitle}" pr\xE9vu le ${formattedDate}`);
      return { success: true, simulated: true, id: `sim-${Date.now()}` };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data };
    } catch (error) {
      console.error("Erreur lors de l'envoi du rappel Resend:", error);
      return { success: false, error: error.message };
    }
  },
  /**
   * Envoi d'un e-mail de réinitialisation de mot de passe
   */
  async sendPasswordResetEmail({ toEmail, userName, resetLink, token }) {
    const resetUrl = resetLink ? buildAbsoluteEmailUrl(resetLink) : token ? buildAbsoluteEmailUrl(`/reset-password?token=${token}`) : buildAbsoluteEmailUrl("/reset-password");
    const subject = "R\xE9initialisation de votre mot de passe - Outlys";
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18;">Outlys</h1>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #5D0D18;">R\xE9initialisation de mot de passe</h2>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 28px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0;">Bonjour${userName ? ` <strong>${userName}</strong>` : ""}, vous avez demand\xE9 la r\xE9initialisation de votre mot de passe Outlys. Cliquez sur le bouton ci-dessous pour en d\xE9finir un nouveau.</p>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 28px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; border-collapse: separate;">
                      <tr>
                        <td align="center" style="background-color: #5D0D18; border-radius: 50px; padding: 0;">
                          <a href="${resetUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 14px 34px; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: bold; text-decoration: none; border-radius: 50px; background-color: #5D0D18;">
                            R\xE9initialiser mon mot de passe
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 20px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Ce lien est valable pendant 1 heure. Cet e-mail a \xE9t\xE9 envoy\xE9 automatiquement par Outlys.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Email de r\xE9initialisation de mot de passe envoy\xE9 \xE0 ${toEmail} (Lien : ${resetUrl})`);
      return { success: true, simulated: true, id: `sim-${Date.now()}` };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data };
    } catch (error) {
      console.error("Erreur lors de l'envoi de la r\xE9initialisation de mot de passe:", error);
      return { success: false, error: error.message };
    }
  },
  /**
   * Envoi d'un e-mail de vérification de compte à l'inscription
   */
  async sendEmailVerification({ toEmail, userName, verifyLink, token }) {
    const finalVerifyUrl = verifyLink ? buildAbsoluteEmailUrl(verifyLink) : token ? buildAbsoluteEmailUrl(`/verify-email?token=${token}`) : buildAbsoluteEmailUrl("/verify-email");
    const subject = "Confirmez votre adresse e-mail - Outlys";
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18; letter-spacing: 0.5px;">Outlys</h1>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #5D0D18;">Bienvenue sur Outlys${userName ? `, ${userName}` : ""} !</h2>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 28px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0;">Merci d'avoir cr\xE9\xE9 votre compte. Pour finaliser votre inscription et s\xE9curiser votre espace, confirmez votre adresse e-mail en cliquant sur le bouton ci-dessous.</p>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="padding-bottom: 28px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto; border-collapse: separate;">
                      <tr>
                        <td align="center" style="background-color: #5D0D18; border-radius: 50px; padding: 0;">
                          <a href="${finalVerifyUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 14px 34px; color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: bold; text-decoration: none; border-radius: 50px; background-color: #5D0D18; letter-spacing: 0.3px;">
                            Confirmer mon adresse e-mail
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 20px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Ce lien est valable pendant 24 heures. Si vous n'\xEAtes pas \xE0 l'origine de cette inscription, vous pouvez ignorer cet e-mail.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Email de v\xE9rification envoy\xE9 \xE0 ${toEmail} (Lien : ${finalVerifyUrl})`);
      return { success: true, simulated: true, id: `sim-${Date.now()}` };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data };
    } catch (error) {
      console.error("Erreur lors de l'envoi de l'e-mail de v\xE9rification:", error);
      return { success: false, error: error.message };
    }
  },
  /**
   * Envoi d'un e-mail d'avertissement de modération
   */
  async sendModerationWarning({
    toEmail,
    userName,
    warningMessage
  }) {
    const appUrl = getCleanAppUrl();
    const subject = "Avertissement de mod\xE9ration - Outlys";
    const escapeHtml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const safeMessageHtml = escapeHtml(warningMessage).replace(/\n/g, "<br />");
    const safeUserName = userName ? escapeHtml(userName) : "";
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <tr>
                  <td align="center" style="padding-bottom: 20px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18;">Outlys</h1>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 19px; font-weight: bold; color: #5D0D18;">Message de la mod\xE9ration Outlys</h2>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom: 20px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0 0 14px 0;">Bonjour${safeUserName ? ` <strong>${safeUserName}</strong>` : ""},</p>
                    <div style="padding: 16px; background-color: #FFF9EB; border: 1px solid #C7B7A3; border-radius: 16px; color: #27272A; font-size: 14px; line-height: 1.6;">
                      ${safeMessageHtml}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 24px;">
                    <a href="${appUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 12px 28px; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; border-radius: 50px; background-color: #5D0D18;">
                      Ouvrir Outlys
                    </a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 18px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Vous pouvez \xE9galement retrouver ce message dans votre rubrique Profil \u2192 Contact & aide.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Avertissement de mod\xE9ration envoy\xE9 \xE0 ${toEmail}`);
      return { success: true, simulated: true, id: `sim-${Date.now()}` };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data };
    } catch (error) {
      console.error("Erreur lors de l'envoi de l'avertissement Resend:", error);
      return { success: false, error: error.message };
    }
  },
  /**
   * Envoi d'un e-mail automatique lorsqu'un compte est supprimé par la modération
   */
  async sendAccountDeletedByModeration({
    toEmail,
    userName,
    userHandle
  }) {
    const subject = "Suppression de votre compte Outlys suite \xE0 un signalement";
    const escapeHtml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const safeName = userName ? escapeHtml(userName) : "";
    const safeHandle = userHandle ? escapeHtml(userHandle) : "";
    const identityLabel = safeName && safeHandle ? `${safeName} (${safeHandle})` : safeName || safeHandle;
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #FAF8F5; padding: 40px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 560px; background-color: #FDFBF7; border: 1px solid #EBE3DA; border-radius: 24px; box-shadow: 0 4px 20px rgba(93, 13, 24, 0.05); overflow: hidden; padding: 36px 28px;">
                <tr>
                  <td align="center" style="padding-bottom: 20px;">
                    <h1 style="margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 30px; font-weight: bold; color: #5D0D18;">Outlys</h1>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 16px;">
                    <h2 style="margin: 0; font-size: 19px; font-weight: bold; color: #5D0D18;">Suppression de votre compte Outlys</h2>
                  </td>
                </tr>
                <tr>
                  <td style="padding-bottom: 22px; font-size: 15px; line-height: 1.6; color: #27272A;">
                    <p style="margin: 0 0 14px 0;">Bonjour${identityLabel ? ` <strong>${identityLabel}</strong>` : ""},</p>
                    <div style="padding: 16px; background-color: #FFF9EB; border: 1px solid #C7B7A3; border-radius: 16px; color: #27272A; font-size: 14px; line-height: 1.65;">
                      Nous vous informons que votre compte Outlys a \xE9t\xE9 d\xE9finitivement supprim\xE9 suite \xE0 un signalement pour non-respect des r\xE8gles d'utilisation de la plateforme.
                    </div>
                    <p style="margin: 16px 0 0 0; font-size: 14px; color: #27272A;">
                      Si vous pensez qu'il s'agit d'une erreur ou si vous avez la moindre question, vous pouvez nous \xE9crire directement \xE0
                      <a href="mailto:boisson.ana@gmail.com" style="color: #5D0D18; font-weight: bold; text-decoration: underline;">boisson.ana@gmail.com</a>.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="border-top: 1px solid #EBE3DA; padding-top: 18px;">
                    <p style="margin: 0; font-size: 12px; color: #8C827A;">Cet e-mail a \xE9t\xE9 envoy\xE9 automatiquement par l'\xE9quipe de mod\xE9ration Outlys.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
    if (!resend) {
      console.log(`[Resend SIMULATION] Notification de suppression de compte envoy\xE9e \xE0 ${toEmail}`);
      return { success: true, simulated: true, id: `sim-${Date.now()}` };
    }
    try {
      const data = await resend.emails.send({
        from: "Outlys <invitation@outlys.fr>",
        to: toEmail,
        subject,
        html: htmlContent
      });
      return { success: true, data };
    } catch (error) {
      console.error("Erreur lors de l'envoi de l'e-mail de suppression de compte Resend:", error);
      return { success: false, error: error.message };
    }
  }
};

// server/events.ts
import Pusher from "pusher";
import dotenv3 from "dotenv";
dotenv3.config();
var EventBroadcaster = class {
  constructor() {
    this.subscribers = /* @__PURE__ */ new Map();
    this.pingInterval = null;
    this.pusher = null;
    this.initPusher();
    this.pingInterval = setInterval(() => {
      this.sendHeartbeat();
    }, 25e3);
  }
  initPusher() {
    const appId = process.env.PUSHER_APP_ID || "2201234";
    const key = process.env.PUSHER_KEY || "ffb22ce4e830df75afc1";
    const secret = process.env.PUSHER_SECRET || "29a8aec981809149bbe6";
    const cluster = process.env.PUSHER_CLUSTER || "eu";
    if (appId && key && secret && !appId.includes("ton_app_id")) {
      try {
        this.pusher = new Pusher({
          appId,
          key,
          secret,
          cluster,
          useTLS: true
        });
        console.log("[Pusher] Initialis\xE9 avec succ\xE8s sur le cluster", cluster);
      } catch (err) {
        console.error("[Pusher] Erreur lors de l'initialisation:", err?.message || err);
      }
    } else {
      console.log("[Pusher] Cl\xE9s non d\xE9finies ou par d\xE9faut, fallback SSE actif");
    }
  }
  addSubscriber(id, res, userId, groupId) {
    this.subscribers.set(id, { id, res, userId, groupId });
  }
  removeSubscriber(id) {
    this.subscribers.delete(id);
  }
  sendHeartbeat() {
    const data = `:ping

`;
    for (const [id, sub] of this.subscribers.entries()) {
      try {
        sub.res.write(data);
      } catch (err) {
        this.subscribers.delete(id);
      }
    }
  }
  broadcast(event) {
    const payload = {
      ...event,
      timestamp: event.timestamp || (/* @__PURE__ */ new Date()).toISOString()
    };
    if (this.pusher) {
      const channels = [];
      if (event.groupId) {
        const cleanG = String(event.groupId).trim();
        const prefixed = cleanG.startsWith("group-") ? cleanG : `group-${cleanG}`;
        if (!channels.includes(prefixed)) channels.push(prefixed);
        if (!channels.includes(cleanG)) channels.push(cleanG);
      }
      if (event.userId) {
        const cleanU = String(event.userId).trim();
        const prefixedU = cleanU.startsWith("user-") ? cleanU : `user-${cleanU}`;
        if (!channels.includes(prefixedU)) channels.push(prefixedU);
      }
      if (!channels.includes("global")) {
        channels.push("global");
      }
      this.pusher.trigger(channels, event.type, payload).catch((err) => {
        console.warn("[Pusher] Erreur lors de l'\xE9mission de l'\xE9v\xE9nement:", err?.message || err);
      });
      if (event.type === "gallery:uploaded") {
        this.pusher.trigger(channels, "photo:uploaded", payload).catch(() => {
        });
      }
      this.pusher.trigger(channels, "outlys-event", payload).catch(() => {
      });
    }
    const message = `data: ${JSON.stringify(payload)}

`;
    for (const [id, sub] of this.subscribers.entries()) {
      try {
        if (!event.groupId && event.userId && sub.userId && event.userId !== sub.userId) {
          continue;
        }
        sub.res.write(message);
      } catch (err) {
        this.subscribers.delete(id);
      }
    }
  }
};
var realtimeBroadcaster = new EventBroadcaster();

// server/cors.ts
function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.trim().toLowerCase().replace(/\/$/, "");
  const mobileOrigins = [
    "capacitor://localhost",
    "ionic://localhost",
    "http://localhost",
    "https://localhost",
    "capacitor://",
    "null"
  ];
  if (mobileOrigins.includes(normalized) || /^capacitor:\/\/[a-zA-Z0-9_.-]+$/.test(normalized)) {
    return true;
  }
  const officialDomains = [
    "https://outlys.fr",
    "https://www.outlys.fr",
    "http://outlys.fr",
    "http://www.outlys.fr",
    "https://test.outlys.fr",
    "http://test.outlys.fr"
  ];
  if (officialDomains.includes(normalized)) return true;
  const envUrls = [
    process.env.APP_URL,
    process.env.CLIENT_URL,
    process.env.FRONTEND_URL,
    process.env.CORS_ORIGIN,
    process.env.VITE_API_URL
  ].filter(Boolean);
  for (const envUrl of envUrls) {
    const cleanEnv = envUrl.trim().toLowerCase().replace(/\/$/, "");
    if (normalized === cleanEnv) return true;
  }
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized);
  const isLanIp = /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(normalized);
  if (isLocalhost || isLanIp) return true;
  const isVercelPreview = /^https:\/\/[a-zA-Z0-9_-]+\.vercel\.app$/.test(normalized);
  if (isVercelPreview) return true;
  return true;
}
function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  const fallbackOrigin = process.env.APP_URL || process.env.CLIENT_URL || process.env.FRONTEND_URL || "https://outlys.fr";
  const allowedOrigin = origin ? origin : fallbackOrigin;
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, x-user-id, x-test-access-token"
  );
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  next();
}

// server/testAccessConfig.ts
import crypto from "crypto";
var TEST_ENV_ACCESS_PASSWORD = "275Cwmct*";
var TOKEN_SALT = "outlys-test-access-gate-v1";
function computeTestAccessToken(password = TEST_ENV_ACCESS_PASSWORD) {
  return crypto.createHmac("sha256", TOKEN_SALT).update(String(password)).digest("hex");
}
function isValidTestAccessPassword(candidate) {
  const expected = String(TEST_ENV_ACCESS_PASSWORD);
  const provided = String(candidate || "");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
function isValidTestAccessToken(token) {
  if (!token || typeof token !== "string") return false;
  const expected = computeTestAccessToken(TEST_ENV_ACCESS_PASSWORD);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(token.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
function isServerTestEnvironment(req) {
  const appEnv = String(process.env.APP_ENV || process.env.VITE_APP_ENV || "").trim().toLowerCase();
  if (appEnv === "test") {
    return true;
  }
  const envUrl = String(process.env.APP_URL || "").trim().toLowerCase();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl.startsWith("http") ? envUrl : `https://${envUrl}`);
      if (parsed.hostname.startsWith("test.")) {
        return true;
      }
    } catch {
    }
  }
  if (req) {
    const forwardedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    if (forwardedHost.startsWith("test.")) {
      return true;
    }
    const originHeader = String(req.headers.origin || "").trim().toLowerCase();
    if (originHeader) {
      try {
        const parsedOrigin = new URL(originHeader);
        if (parsedOrigin.hostname.startsWith("test.")) {
          return true;
        }
      } catch {
      }
    }
  }
  return false;
}

// server/api.ts
var apiRouter = Router();
var getRequestAppUrl = (req) => {
  if (process.env.APP_URL && process.env.APP_URL.trim()) {
    return getCleanAppUrl();
  }
  const forwardedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (forwardedHost) {
    const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    const isLocal = forwardedHost.startsWith("localhost") || forwardedHost.startsWith("127.0.0.1");
    const proto = forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : isLocal ? "http" : "https";
    return getCleanAppUrl(`${proto}://${forwardedHost}`);
  }
  return getCleanAppUrl();
};
var handleSseConnection = (req, res) => {
  const origin = req.headers.origin;
  const headers = {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no"
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Vary"] = "Origin";
  }
  res.writeHead(200, headers);
  const subId = `sub-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const userId = req.query.userId;
  const groupId = req.query.groupId;
  realtimeBroadcaster.addSubscriber(subId, res, userId, groupId);
  res.write(`data: ${JSON.stringify({ type: "connected", subscriberId: subId, timestamp: (/* @__PURE__ */ new Date()).toISOString() })}

`);
  req.on("close", () => {
    realtimeBroadcaster.removeSubscriber(subId);
  });
};
apiRouter.get("/events/stream", handleSseConnection);
apiRouter.get("/sse", handleSseConnection);
apiRouter.use(async (req, _res, next) => {
  const userId = (req.headers["x-user-id"] || req.query.userId)?.trim();
  if (userId && userId.startsWith("user-") && userId !== "user-me") {
    query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [userId]).catch(() => {
    });
  }
  next();
});
var toIsoDateString = (val) => {
  if (val === null || val === void 0 || val === "") return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val.toISOString();
  }
  if (typeof val === "number" && !isNaN(val)) {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const direct = new Date(trimmed);
    if (!isNaN(direct.getTime())) return direct.toISOString();
    if (trimmed.includes(" ") && !trimmed.includes("T")) {
      const normalized = new Date(trimmed.replace(" ", "T"));
      if (!isNaN(normalized.getTime())) return normalized.toISOString();
    }
    return trimmed;
  }
  return null;
};
var detectMusicPlatform = (url) => {
  const lower = (url || "").toLowerCase();
  if (lower.includes("spotify.com") || lower.includes("spoti.fi")) return "spotify";
  if (lower.includes("deezer.com") || lower.includes("dzr.page.link")) return "deezer";
  if (lower.includes("music.apple.com") || lower.includes("itunes.apple.com")) return "apple_music";
  if (lower.includes("music.youtube.com") || lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube_music";
  return "other";
};
var lot70ASchemaPromise = null;
var ensureLot70ASchema = () => {
  if (!lot70ASchemaPromise) {
    lot70ASchemaPromise = (async () => {
      try {
        await query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS public_rsvp_token VARCHAR(100);`);
        await query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_events_public_rsvp_token ON events(public_rsvp_token) WHERE public_rsvp_token IS NOT NULL;`);
        await query(`ALTER TABLE gallery_items ADD COLUMN IF NOT EXISTS event_id VARCHAR(100);`);
        await query(`ALTER TABLE expenses ADD COLUMN IF NOT EXISTS event_id VARCHAR(100);`);
        await query(`
          CREATE TABLE IF NOT EXISTS event_carpools (
            id VARCHAR(100) PRIMARY KEY,
            event_id VARCHAR(100) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            group_id VARCHAR(100) REFERENCES groups(id) ON DELETE CASCADE,
            driver_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
            driver_name VARCHAR(255) NOT NULL,
            driver_avatar TEXT DEFAULT '',
            car_label VARCHAR(255) DEFAULT '',
            departure_location VARCHAR(255) DEFAULT '',
            seats_total INTEGER NOT NULL DEFAULT 3,
            passengers JSONB DEFAULT '[]'::jsonb,
            notes TEXT DEFAULT '',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`CREATE INDEX IF NOT EXISTS idx_event_carpools_event_id ON event_carpools(event_id);`);
        await query(`
          CREATE TABLE IF NOT EXISTS event_playlists (
            id VARCHAR(100) PRIMARY KEY,
            event_id VARCHAR(100) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            group_id VARCHAR(100) REFERENCES groups(id) ON DELETE CASCADE,
            title VARCHAR(255) NOT NULL,
            url TEXT NOT NULL,
            platform VARCHAR(50) DEFAULT 'other',
            added_by_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
            added_by_name VARCHAR(255) DEFAULT '',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`CREATE INDEX IF NOT EXISTS idx_event_playlists_event_id ON event_playlists(event_id);`);
        await query(`
          CREATE TABLE IF NOT EXISTS event_schedule_items (
            id VARCHAR(100) PRIMARY KEY,
            event_id VARCHAR(100) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            group_id VARCHAR(100) REFERENCES groups(id) ON DELETE CASCADE,
            title VARCHAR(255) NOT NULL,
            item_date VARCHAR(20) DEFAULT '',
            item_time VARCHAR(10) DEFAULT '',
            location VARCHAR(255) DEFAULT '',
            note TEXT DEFAULT '',
            added_by_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
            added_by_name VARCHAR(255) DEFAULT '',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`CREATE INDEX IF NOT EXISTS idx_event_schedule_items_event_id ON event_schedule_items(event_id);`);
      } catch (err) {
        console.error("Lot 70A schema migration warning:", err);
      }
    })();
  }
  return lot70ASchemaPromise;
};
var lot70BSchemaPromise = null;
var ensureLot70BSchema = () => {
  if (!lot70BSchemaPromise) {
    lot70BSchemaPromise = (async () => {
      try {
        await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT TRUE;`);
        await query(`UPDATE users SET email_verified = TRUE WHERE email_verified IS NULL;`);
        await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token VARCHAR(255);`);
        await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token_expires TIMESTAMP WITH TIME ZONE;`);
        await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_last_sent_at TIMESTAMP WITH TIME ZONE;`);
        await query(`
          CREATE TABLE IF NOT EXISTS reports (
            id VARCHAR(100) PRIMARY KEY,
            reporter_id VARCHAR(100) NOT NULL,
            reporter_name VARCHAR(255) DEFAULT '',
            target_type VARCHAR(50) NOT NULL,
            target_id VARCHAR(100) NOT NULL,
            target_user_id VARCHAR(100),
            target_label TEXT DEFAULT '',
            group_id VARCHAR(100),
            reason VARCHAR(100) NOT NULL,
            comment TEXT DEFAULT '',
            status VARCHAR(50) DEFAULT 'pending',
            action_taken VARCHAR(50),
            action_at TIMESTAMP WITH TIME ZONE,
            warning_message TEXT DEFAULT '',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS action_taken VARCHAR(50);`);
        await query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS action_at TIMESTAMP WITH TIME ZONE;`);
        await query(`ALTER TABLE reports ADD COLUMN IF NOT EXISTS warning_message TEXT DEFAULT '';`);
        await query(`CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, created_at DESC);`);
        await query(`
          CREATE TABLE IF NOT EXISTS user_blocks (
            blocker_id VARCHAR(100) NOT NULL,
            blocked_id VARCHAR(100) NOT NULL,
            blocked_name VARCHAR(255) DEFAULT '',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            PRIMARY KEY (blocker_id, blocked_id)
          );
        `);
        await query(`CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker_id ON user_blocks(blocker_id);`);
        await query(`
          CREATE TABLE IF NOT EXISTS daily_visits (
            visit_date DATE PRIMARY KEY,
            visit_count INTEGER NOT NULL DEFAULT 0,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`
          CREATE TABLE IF NOT EXISTS support_messages (
            id VARCHAR(100) PRIMARY KEY,
            user_id VARCHAR(100) NOT NULL,
            user_name VARCHAR(255) DEFAULT '',
            user_email VARCHAR(255) DEFAULT '',
            user_avatar TEXT DEFAULT '',
            sender_role VARCHAR(20) NOT NULL DEFAULT 'user',
            sender_id VARCHAR(100) NOT NULL,
            sender_name VARCHAR(255) DEFAULT '',
            content TEXT NOT NULL,
            read_by_user BOOLEAN DEFAULT FALSE,
            read_by_admin BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          );
        `);
        await query(`CREATE INDEX IF NOT EXISTS idx_support_messages_user_created ON support_messages(user_id, created_at ASC);`);
        await query(`CREATE INDEX IF NOT EXISTS idx_support_messages_unread_admin ON support_messages(read_by_admin, sender_role);`);
      } catch (err) {
        console.error("Lot 70B schema migration warning:", err);
      }
    })();
  }
  return lot70BSchemaPromise;
};
(async () => {
  try {
    await ensureLot70ASchema();
    await ensureLot70BSchema();
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE;`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_password_token VARCHAR(255);`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_password_expires TIMESTAMP;`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date DATE;`);
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();`);
    await query(`ALTER TABLE poll_options ADD COLUMN IF NOT EXISTS end_date_value TEXT;`);
    await query(`ALTER TABLE logistics_tasks ADD COLUMN IF NOT EXISTS event_id VARCHAR(50) REFERENCES events(id) ON DELETE CASCADE;`);
    await query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS system_type VARCHAR(50);`);
    await query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS call_type VARCHAR(50);`);
    await query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS call_id VARCHAR(100);`);
    await query(`
      CREATE TABLE IF NOT EXISTS invitations (
        id VARCHAR(50) PRIMARY KEY,
        token VARCHAR(100) UNIQUE NOT NULL,
        email VARCHAR(255) NOT NULL,
        group_id VARCHAR(50) REFERENCES groups(id) ON DELETE CASCADE,
        inviter_id VARCHAR(50) REFERENCES users(id) ON DELETE SET NULL,
        type VARCHAR(50) DEFAULT 'group',
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        expires_at TIMESTAMP WITH TIME ZONE
      );
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS debt_settlements (
        id VARCHAR(100) PRIMARY KEY,
        group_id VARCHAR(50),
        from_user_id VARCHAR(50),
        to_user_id VARCHAR(50),
        amount NUMERIC(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'settled',
        settled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS device_push_tokens (
        id VARCHAR(100) PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        token TEXT NOT NULL,
        platform VARCHAR(50) DEFAULT 'mobile',
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(user_id, token)
      );
    `);
    await query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'name') THEN
          ALTER TABLE users ADD COLUMN name TEXT;
        END IF;
      END $$;
    `);
    await query(`ALTER TABLE debt_settlements DROP CONSTRAINT IF EXISTS debt_settlements_from_user_id_fkey;`);
    await query(`ALTER TABLE debt_settlements DROP CONSTRAINT IF EXISTS debt_settlements_to_user_id_fkey;`);
    await query(`ALTER TABLE debt_settlements DROP CONSTRAINT IF EXISTS debt_settlements_group_id_fkey;`);
    await query(`
      UPDATE users
      SET handle = 'deleted_' || id || '_' || substr(md5(random()::text), 1, 6)
      WHERE handle ILIKE '%utilisateur_supprime%' 
         OR handle ILIKE '%utilisateur%supprim%'
         OR (is_deleted = TRUE AND (handle IS NULL OR handle = '' OR handle LIKE '@deleted_%' OR handle LIKE 'deleted_%'));
    `);
  } catch (e) {
    console.error("Migration error (can be ignored if table locked):", e);
  }
})();
apiRouter.get("/users", async (_req, res) => {
  try {
    const result = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              email, handle, avatar, shares, theme_preference as "themePreference"
       FROM users
       WHERE COALESCE(is_deleted, false) = false
       ORDER BY name ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /users:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/users/search", async (req, res) => {
  try {
    const rawQuery = (req.query.q || req.query.query || "").trim();
    const currentUserId = req.query.userId?.trim();
    if (!rawQuery) {
      return res.json([]);
    }
    const cleanHandleWithoutAt = rawQuery.replace(/^@+/, "").trim();
    const cleanHandleWithAt = `@${cleanHandleWithoutAt}`;
    const result = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              handle, handle as "username", avatar, avatar as "avatar_url", shares
       FROM users
       WHERE COALESCE(is_deleted, false) = false
         AND ($4 = '' OR id != $4)
         AND (
           LOWER(REPLACE(handle, '@', '')) = LOWER($1)
           OR LOWER(TRIM(handle)) = LOWER(TRIM($2))
           OR (LOWER(REPLACE(handle, '@', '')) LIKE LOWER($1) || '%')
           OR LOWER(TRIM(email)) = LOWER(TRIM($3))
           OR (LOWER(TRIM(email)) LIKE LOWER(TRIM($3)) || '%' AND $3 LIKE '%@%')
         )
       ORDER BY (
         CASE 
           WHEN LOWER(REPLACE(handle, '@', '')) = LOWER($1) OR LOWER(TRIM(handle)) = LOWER(TRIM($2)) THEN 1
           WHEN LOWER(TRIM(email)) = LOWER(TRIM($3)) THEN 2
           WHEN LOWER(REPLACE(handle, '@', '')) LIKE LOWER($1) || '%' THEN 3
           ELSE 4
         END
       ) ASC, handle ASC
       LIMIT 15`,
      [cleanHandleWithoutAt, cleanHandleWithAt, rawQuery, currentUserId || ""]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /users/search:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/auth/check-handle", async (req, res) => {
  try {
    const handle = req.query.handle || "";
    if (!handle.trim()) {
      return res.json({ available: true });
    }
    const cleanHandle = handle.startsWith("@") ? handle : `@${handle}`;
    const existing = await query(`SELECT id FROM users WHERE handle ILIKE $1`, [cleanHandle]);
    res.json({ available: existing.rows.length === 0 });
  } catch (err) {
    console.error("Error in GET /auth/check-handle:", err);
    res.status(500).json({ error: err.message });
  }
});
function validatePasswordRules(pwd) {
  if (!pwd || pwd.length < 8) {
    return "Le mot de passe doit comporter au moins 8 caract\xE8res";
  }
  if (!/[A-Z]/.test(pwd)) {
    return "Le mot de passe doit comporter au moins 1 majuscule";
  }
  if (!/[a-z]/.test(pwd)) {
    return "Le mot de passe doit comporter au moins 1 minuscule";
  }
  const specialCharsRegex = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
  if (!specialCharsRegex.test(pwd)) {
    return "Le mot de passe doit comporter au moins 1 caract\xE8re sp\xE9cial parmi : ! \"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
  }
  return null;
}
apiRouter.post("/auth/register", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const { name, firstName, lastName = "", email, handle, password, avatar, birthDate, birth_date, parentalConsent, website, website_hp, honeypot } = req.body;
    if (website || website_hp || honeypot) {
      console.warn("[Anti-Spam] Tentative d\u2019inscription automatis\xE9e bloqu\xE9e via honeypot");
      return res.status(400).json({ error: "Validation \xE9chou\xE9e (tentative automatis\xE9e d\xE9tect\xE9e)" });
    }
    const displayName = (name !== void 0 ? name : firstName ? `${firstName} ${lastName}`.trim() : "")?.trim();
    if (!email || !displayName) {
      return res.status(400).json({ error: "Le nom et l\u2019e-mail sont obligatoires" });
    }
    if (!handle || !handle.trim()) {
      return res.status(400).json({ error: "Le pseudo est obligatoire" });
    }
    const rawBirthDate = (birthDate || birth_date)?.trim();
    if (!rawBirthDate) {
      return res.status(400).json({ error: "La date de naissance est obligatoire" });
    }
    const birth = new Date(rawBirthDate);
    if (isNaN(birth.getTime())) {
      return res.status(400).json({ error: "Date de naissance invalide" });
    }
    const today = /* @__PURE__ */ new Date();
    let calculatedAge = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || monthDiff === 0 && today.getDate() < birth.getDate()) {
      calculatedAge--;
    }
    if (calculatedAge < 13) {
      return res.status(400).json({ error: "Vous devez avoir au moins 13 ans pour cr\xE9er un compte Outlys." });
    }
    if ((calculatedAge === 13 || calculatedAge === 14) && !parentalConsent) {
      return res.status(400).json({
        error: "L\u2019accord de vos parents ou repr\xE9sentants l\xE9gaux est obligatoire pour cr\xE9er un compte."
      });
    }
    const passwordError = validatePasswordRules(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    const cleanHandle = handle.startsWith("@") ? handle.trim() : `@${handle.trim()}`;
    const cleanEmail = email.trim().toLowerCase();
    const handleExists = await query(`SELECT id FROM users WHERE handle ILIKE $1`, [cleanHandle]);
    if (handleExists.rows.length > 0) {
      return res.status(400).json({ error: "Ce pseudo est d\xE9j\xE0 utilis\xE9, veuillez en choisir un autre." });
    }
    const emailExists = await query(`SELECT id FROM users WHERE email ILIKE $1`, [cleanEmail]);
    if (emailExists.rows.length > 0) {
      return res.status(400).json({ error: "Un compte avec cet e-mail existe d\xE9j\xE0" });
    }
    const userId = `user-${crypto2.randomUUID()}`;
    const userAvatar = avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80";
    const verificationToken = crypto2.randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1e3).toISOString();
    const insertRes = await query(
      `INSERT INTO users (
         id, name, email, handle, avatar, shares, theme_preference, password_hash, birth_date,
         email_verified, verification_token, verification_token_expires, verification_last_sent_at, last_active_at
       )
       VALUES ($1, $2, $3, $4, $5, 1, 'light', $6, $7, FALSE, $8, $9, NOW(), NOW())
       RETURNING id, name, name as "firstName", '' as "lastName", email, handle, avatar, shares,
                 theme_preference as "themePreference", birth_date as "birthDate", email_verified as "emailVerified"`,
      [userId, displayName, cleanEmail, cleanHandle, userAvatar, password, rawBirthDate, verificationToken, verificationExpires]
    );
    await emailService.sendEmailVerification({
      toEmail: cleanEmail,
      userName: displayName,
      token: verificationToken,
      verifyLink: buildAbsoluteEmailUrl(`/verify-email?token=${verificationToken}`, getRequestAppUrl(req))
    });
    res.json({
      ...insertRes.rows[0],
      emailVerified: false,
      requiresEmailVerification: true,
      message: "Un e-mail de v\xE9rification vient d\u2019\xEAtre envoy\xE9 \xE0 votre adresse."
    });
  } catch (err) {
    console.error("Error in POST /auth/register:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get(["/auth/verify-email", "/auth/verify-email/:token"], async (req, res) => {
  try {
    await ensureLot70BSchema();
    const token = String(req.params.token || req.query.token || "").trim();
    if (!token) {
      return res.status(400).json({ error: "Jeton de v\xE9rification manquant." });
    }
    const userRes = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              email, handle, avatar, shares, theme_preference as "themePreference",
              birth_date as "birthDate", email_verified as "emailVerified",
              verification_token_expires as "expiresAt"
       FROM users
       WHERE verification_token = $1
       LIMIT 1`,
      [token]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "Ce lien de v\xE9rification est invalide ou a d\xE9j\xE0 \xE9t\xE9 utilis\xE9." });
    }
    const user = userRes.rows[0];
    if (user.expiresAt && new Date(user.expiresAt).getTime() < Date.now()) {
      return res.status(410).json({
        error: "Ce lien de v\xE9rification a expir\xE9. Demandez-en un nouveau ci-dessous.",
        expired: true,
        email: user.email
      });
    }
    await query(
      `UPDATE users
       SET email_verified = TRUE,
           verification_token = NULL,
           verification_token_expires = NULL,
           last_active_at = NOW()
       WHERE id = $1`,
      [user.id]
    );
    const { expiresAt, ...profile } = user;
    res.json({
      success: true,
      message: "Votre adresse e-mail est confirm\xE9e ! Votre compte Outlys est maintenant actif.",
      user: { ...profile, emailVerified: true }
    });
  } catch (err) {
    console.error("Error in GET /auth/verify-email:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/auth/resend-verification", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ error: "Adresse e-mail requise." });
    }
    const userRes = await query(
      `SELECT id, name, email, COALESCE(email_verified, TRUE) as "emailVerified",
              verification_last_sent_at as "lastSentAt"
       FROM users
       WHERE email ILIKE $1 AND COALESCE(is_deleted, false) = false
       LIMIT 1`,
      [email]
    );
    if (userRes.rows.length === 0) {
      return res.json({
        success: true,
        message: "Si un compte non v\xE9rifi\xE9 existe avec cette adresse, un nouvel e-mail a \xE9t\xE9 envoy\xE9.",
        cooldownSeconds: 60
      });
    }
    const user = userRes.rows[0];
    if (user.emailVerified) {
      return res.json({
        success: true,
        alreadyVerified: true,
        message: "Cette adresse e-mail est d\xE9j\xE0 confirm\xE9e. Vous pouvez vous connecter."
      });
    }
    if (user.lastSentAt) {
      const elapsedSec = Math.floor((Date.now() - new Date(user.lastSentAt).getTime()) / 1e3);
      if (elapsedSec < 60) {
        const retryAfterSeconds = 60 - elapsedSec;
        return res.status(429).json({
          error: `Veuillez patienter ${retryAfterSeconds} seconde${retryAfterSeconds > 1 ? "s" : ""} avant de renvoyer l'e-mail.`,
          retryAfterSeconds
        });
      }
    }
    const newToken = crypto2.randomBytes(32).toString("hex");
    const newExpires = new Date(Date.now() + 24 * 60 * 60 * 1e3).toISOString();
    await query(
      `UPDATE users
       SET verification_token = $1,
           verification_token_expires = $2,
           verification_last_sent_at = NOW()
       WHERE id = $3`,
      [newToken, newExpires, user.id]
    );
    await emailService.sendEmailVerification({
      toEmail: user.email,
      userName: user.name,
      token: newToken,
      verifyLink: buildAbsoluteEmailUrl(`/verify-email?token=${newToken}`, getRequestAppUrl(req))
    });
    res.json({
      success: true,
      message: "Un nouvel e-mail de v\xE9rification vient d\u2019\xEAtre envoy\xE9.",
      cooldownSeconds: 60
    });
  } catch (err) {
    console.error("Error in POST /auth/resend-verification:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/auth/login", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const { emailOrHandle, password } = req.body;
    if (!emailOrHandle || !emailOrHandle.trim()) {
      return res.status(400).json({ error: "Veuillez saisir votre e-mail ou pseudo" });
    }
    if (!password || !password.trim()) {
      return res.status(400).json({ error: "Veuillez saisir votre mot de passe" });
    }
    const result = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              email, handle, avatar, shares, theme_preference as "themePreference",
              birth_date as "birthDate", COALESCE(email_verified, TRUE) as "emailVerified", password_hash
       FROM users
       WHERE (email ILIKE $1 OR handle ILIKE $1) AND COALESCE(is_deleted, false) = false
       LIMIT 1`,
      [emailOrHandle.trim()]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Compte introuvable avec cet identifiant" });
    }
    const user = result.rows[0];
    if (!user.password_hash || user.password_hash !== password.trim()) {
      return res.status(401).json({ error: "Mot de passe incorrect" });
    }
    if (user.emailVerified === false) {
      return res.status(403).json({
        error: "Veuillez confirmer votre adresse e-mail via le lien re\xE7u avant de vous connecter.",
        requiresEmailVerification: true,
        email: user.email
      });
    }
    await query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [user.id]);
    const { password_hash, ...profile } = user;
    res.json(profile);
  } catch (err) {
    console.error("Error in POST /auth/login:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/auth/google", async (req, res) => {
  try {
    const { email, name, firstName, lastName, avatar, googleId } = req.body;
    const displayName = (name !== void 0 ? name : firstName ? `${firstName} ${lastName || ""}`.trim() : "Utilisateur")?.trim() || "Utilisateur";
    if (!email) {
      return res.status(400).json({ error: "Email Google manquant" });
    }
    const existing = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              email, handle, avatar, shares, theme_preference as "themePreference", birth_date as "birthDate"
       FROM users
       WHERE (google_id IS NOT NULL AND google_id = $1) OR email ILIKE $2
       LIMIT 1`,
      [googleId || "", email]
    );
    if (existing.rows.length > 0) {
      if (googleId) {
        await query(`UPDATE users SET google_id = $1, last_active_at = NOW() WHERE id = $2 AND (google_id IS NULL OR google_id = '')`, [googleId, existing.rows[0].id]);
      } else {
        await query(`UPDATE users SET last_active_at = NOW() WHERE id = $1`, [existing.rows[0].id]);
      }
      return res.json(existing.rows[0]);
    }
    const userId = `user-google-${crypto2.randomUUID()}`;
    const cleanPrefix = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "") || "user";
    let handle = `@${cleanPrefix}`;
    const existingHandle = await query(`SELECT id FROM users WHERE handle ILIKE $1`, [handle]);
    if (existingHandle.rows.length > 0) {
      handle = `@${cleanPrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    }
    const userAvatar = avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80";
    const insertRes = await query(
      `INSERT INTO users (id, name, email, handle, avatar, shares, theme_preference, password_hash, google_id)
       VALUES ($1, $2, $3, $4, $5, 1, 'light', 'google_oauth', $6)
       RETURNING id, name, name as "firstName", '' as "lastName", email, handle, avatar, shares, theme_preference as "themePreference"`,
      [userId, displayName, email, handle, userAvatar, googleId || userId]
    );
    res.json(insertRes.rows[0]);
  } catch (err) {
    console.error("Error in POST /auth/google:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ error: "Veuillez saisir votre adresse e-mail" });
    }
    const cleanEmail = email.trim().toLowerCase();
    const userRes = await query(
      `SELECT id, name, name as "firstName", email
       FROM users
       WHERE email ILIKE $1
       LIMIT 1`,
      [cleanEmail]
    );
    if (userRes.rows.length > 0) {
      const user = userRes.rows[0];
      const token = crypto2.randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 36e5);
      await query(
        `UPDATE users SET reset_password_token = $1, reset_password_expires = $2 WHERE id = $3`,
        [token, expires, user.id]
      );
      const resetLink = buildAbsoluteEmailUrl(`/reset-password?token=${token}`, getRequestAppUrl(req));
      emailService.sendPasswordResetEmail({
        toEmail: user.email,
        userName: user.name || user.firstName,
        resetLink,
        token
      }).catch((e) => console.error("Background password reset email failed:", e));
    }
    res.json({
      success: true,
      message: "Si un compte est associ\xE9 \xE0 cette adresse, un e-mail de r\xE9initialisation de mot de passe a \xE9t\xE9 envoy\xE9."
    });
  } catch (err) {
    console.error("Error in POST /auth/forgot-password:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/auth/verify-reset-token/:token", async (req, res) => {
  try {
    const { token } = req.params;
    const userRes = await query(
      `SELECT id, email, name, name as "firstName" FROM users WHERE reset_password_token = $1 AND reset_password_expires > NOW() LIMIT 1`,
      [token]
    );
    if (userRes.rows.length === 0) {
      return res.status(400).json({ valid: false, error: "Ce lien de r\xE9initialisation est invalide ou a expir\xE9." });
    }
    res.json({ valid: true, email: userRes.rows[0].email, name: userRes.rows[0].name, firstName: userRes.rows[0].firstName });
  } catch (err) {
    console.error("Error in GET /auth/verify-reset-token:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !token.trim()) {
      return res.status(400).json({ error: "Jeton de r\xE9initialisation manquant" });
    }
    const passwordError = validatePasswordRules(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    const userRes = await query(
      `SELECT id, name, email
       FROM users
       WHERE reset_password_token = $1 AND reset_password_expires > NOW()
       LIMIT 1`,
      [token.trim()]
    );
    if (userRes.rows.length === 0) {
      return res.status(400).json({
        error: "Ce lien de r\xE9initialisation est invalide ou a expir\xE9. Veuillez renouveler votre demande."
      });
    }
    const user = userRes.rows[0];
    await query(
      `UPDATE users
       SET password_hash = $1, reset_password_token = NULL, reset_password_expires = NULL
       WHERE id = $2`,
      [password.trim(), user.id]
    );
    res.json({
      success: true,
      message: "Votre mot de passe a \xE9t\xE9 r\xE9initialis\xE9 avec succ\xE8s ! Vous pouvez maintenant vous connecter."
    });
  } catch (err) {
    console.error("Error in POST /auth/reset-password:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/users/:id/password", async (req, res) => {
  try {
    const { id } = req.params;
    const { currentPassword, newPassword } = req.body;
    const passwordError = validatePasswordRules(newPassword);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    const userRes = await query(`SELECT password_hash FROM users WHERE id = $1`, [id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }
    const user = userRes.rows[0];
    if (user.password_hash && user.password_hash !== "default" && currentPassword && user.password_hash !== currentPassword) {
      return res.status(401).json({ error: "Ancien mot de passe incorrect" });
    }
    await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newPassword, id]);
    res.json({ success: true, message: "Mot de passe mis \xE0 jour avec succ\xE8s" });
  } catch (err) {
    console.error("Error in POST /users/:id/password:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get(["/me", "/user/me", "/users/:id?"], async (req, res) => {
  try {
    const userId = (req.params.id || req.query.userId || req.headers["x-user-id"])?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const result = await query(
      `SELECT id, name, name as "firstName", '' as "lastName",
              email, handle, avatar, shares, theme_preference as "themePreference"
       FROM users
       WHERE id = $1`,
      [userId]
    );
    if (result.rows.length > 0) {
      return res.json(result.rows[0]);
    }
    return res.status(401).json({ error: "Session invalide ou compte introuvable" });
  } catch (err) {
    console.error("Error in GET /user/me:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, firstName, lastName, email, handle, avatar, shares, themePreference } = req.body;
    const updatedName = (name !== void 0 ? name : firstName ? `${firstName} ${lastName || ""}`.trim() : void 0)?.trim();
    const result = await query(
      `UPDATE users
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           handle = COALESCE($3, handle),
           avatar = COALESCE($4, avatar),
           shares = COALESCE($5, shares),
           theme_preference = COALESCE($6, theme_preference)
       WHERE id = $7
       RETURNING id, name, name as "firstName", '' as "lastName", email, handle, avatar, shares, theme_preference as "themePreference"`,
      [updatedName, email, handle, avatar, shares, themePreference, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    const updatedUser = result.rows[0];
    realtimeBroadcaster.broadcast({
      type: "user:updated",
      userId: id,
      data: updatedUser
    });
    res.json(updatedUser);
  } catch (err) {
    console.error("Error in PUT /users/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await query(`DELETE FROM notifications WHERE user_id = $1`, [id]);
    await query(`DELETE FROM event_rsvps WHERE user_id = $1`, [id]);
    await query(`DELETE FROM group_members WHERE user_id = $1`, [id]);
    await query(`DELETE FROM friends WHERE user_id = $1 OR friend_id = $1`, [id]);
    await query(`DELETE FROM logistics_tasks WHERE assigned_to_id = $1 OR created_by = $1`, [id]);
    await query(`DELETE FROM expenses WHERE paid_by_id = $1`, [id]);
    await query(`DELETE FROM chat_messages WHERE sender_id = $1`, [id]);
    await query(`DELETE FROM gallery_items WHERE uploader_id = $1`, [id]);
    await query(`DELETE FROM poll_options WHERE poll_id IN (SELECT id FROM polls WHERE created_by = $1)`, [id]);
    await query(`DELETE FROM polls WHERE created_by = $1`, [id]);
    await query(`DELETE FROM events WHERE organizer_id = $1`, [id]);
    await query(`DELETE FROM groups WHERE created_by = $1`, [id]);
    const delRes = await query(`DELETE FROM users WHERE id = $1 RETURNING id`, [id]);
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }
    realtimeBroadcaster.broadcast({
      type: "user:deleted",
      userId: id,
      data: { userId: id }
    });
    res.json({ success: true, userId: id });
  } catch (err) {
    console.error("Error in DELETE /users/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/friends", async (req, res) => {
  try {
    const userId = req.query.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const result = await query(
      `SELECT u.id, u.name, u.name as "firstName", '' as "lastName",
              u.handle, u.handle as "username", u.avatar, u.avatar as "avatar_url", u.shares, f.status
       FROM friends f
       JOIN users u ON f.friend_id = u.id
       WHERE f.user_id = $1
       ORDER BY u.name ASC`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /friends:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post(["/friends", "/friends/invite"], async (req, res) => {
  try {
    const userId = req.body.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const { handleOrEmail, handlesOrEmails, emails } = req.body;
    const rawList = Array.isArray(handlesOrEmails) ? handlesOrEmails : Array.isArray(emails) ? emails : typeof handleOrEmail === "string" && handleOrEmail ? [handleOrEmail] : [];
    const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const cleanedList = [...new Set(rawList.map((item) => typeof item === "string" ? item.trim() : "").filter(Boolean))];
    if (cleanedList.length === 0) {
      return res.status(400).json({ error: "Veuillez saisir au moins un @pseudo ou une adresse e-mail" });
    }
    const senderRes = await query(`SELECT name, name as "firstName", '' as "lastName", handle FROM users WHERE id = $1`, [userId]);
    const sender = senderRes.rows[0] || { name: "Un ami", firstName: "Un ami", lastName: "", handle: "@ami" };
    const senderName = sender.name || "Un ami";
    const appBaseUrl = getCleanAppUrl();
    const results = [];
    const isSingleLegacyMode = !Array.isArray(handlesOrEmails) && !Array.isArray(emails) && cleanedList.length === 1;
    for (const item of cleanedList) {
      const cleanHandleWithoutAt = item.replace(/^@+/, "").trim();
      const cleanHandleWithAt = `@${cleanHandleWithoutAt}`;
      const targetUserRes = await query(
        `SELECT id, name, name as "firstName", '' as "lastName",
                handle, email, avatar, shares
         FROM users
         WHERE COALESCE(is_deleted, false) = false
           AND (
             LOWER(REPLACE(handle, '@', '')) = LOWER($1)
             OR LOWER(TRIM(handle)) = LOWER(TRIM($2))
             OR LOWER(TRIM(email)) = LOWER(TRIM($3))
           )
         ORDER BY (
           CASE 
             WHEN LOWER(REPLACE(handle, '@', '')) = LOWER($1) OR LOWER(TRIM(handle)) = LOWER(TRIM($2)) THEN 1
             ELSE 2
           END
         ) ASC
         LIMIT 1`,
        [cleanHandleWithoutAt, cleanHandleWithAt, item]
      );
      const targetUser = targetUserRes.rows[0];
      if (targetUser) {
        if (targetUser.id === userId) {
          if (isSingleLegacyMode) {
            return res.status(400).json({ error: "Vous ne pouvez pas vous ajouter vous-m\xEAme en ami" });
          }
          continue;
        }
        await query(
          `INSERT INTO friends (user_id, friend_id, status)
           VALUES ($1, $2, 'pending_sent')
           ON CONFLICT (user_id, friend_id)
           DO UPDATE SET status = 'pending_sent'`,
          [userId, targetUser.id]
        );
        await query(
          `INSERT INTO friends (user_id, friend_id, status)
           VALUES ($1, $2, 'pending_received')
           ON CONFLICT (user_id, friend_id)
           DO UPDATE SET status = 'pending_received'`,
          [targetUser.id, userId]
        );
        const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
        const notifMessage = `${senderName} (${sender.handle || "@pseudo"}) vous a envoy\xE9 une demande d'ami.`;
        await query(
          `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read)
           VALUES ($1, $2, 'invite', 'Nouvelle demande d''ami', $3, NOW(), false)`,
          [notifId, targetUser.id, notifMessage]
        );
        realtimeBroadcaster.broadcast({
          type: "notification:created",
          userId: targetUser.id,
          data: {
            id: notifId,
            userId: targetUser.id,
            type: "invite",
            title: "Nouvelle demande d'ami",
            message: notifMessage,
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            read: false
          }
        });
        realtimeBroadcaster.broadcast({
          type: "friend:requested",
          userId: targetUser.id,
          data: { senderId: userId, targetId: targetUser.id }
        });
        realtimeBroadcaster.broadcast({
          type: "friend:requested",
          userId,
          data: { senderId: userId, targetId: targetUser.id }
        });
        realtimeBroadcaster.broadcast({
          type: "friend:requested",
          data: { senderId: userId, targetId: targetUser.id }
        });
        if (targetUser.email && !targetUser.email.endsWith("@outlys.fr") && !targetUser.email.endsWith("@outly.app")) {
          emailService.sendInvitation({
            toEmail: targetUser.email,
            senderName
          }).catch((e) => console.error("Background Resend email invite failed:", e));
        }
        results.push({
          ...targetUser,
          status: "pending_sent",
          type: "user"
        });
      } else if (EMAIL_REGEX.test(item)) {
        const invId = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const token = crypto2.randomUUID();
        await query(
          `INSERT INTO invitations (id, token, email, inviter_id, type, status, created_at)
           VALUES ($1, $2, $3, $4, 'friend', 'pending', NOW())`,
          [invId, token, item.toLowerCase(), userId]
        );
        const personalInviteLink = buildAbsoluteEmailUrl(`/join?token=${token}&type=friend`, getRequestAppUrl(req));
        emailService.sendInvitation({
          toEmail: item.toLowerCase(),
          senderName,
          inviteLink: personalInviteLink,
          token
        }).catch((e) => console.error("Background Resend friend invite failed:", e));
        results.push({
          id: invId,
          email: item.toLowerCase(),
          token,
          firstName: item.split("@")[0],
          lastName: "",
          handle: `@${item.split("@")[0]}`,
          avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${item}`,
          status: "pending_sent",
          type: "invite_pending"
        });
      } else if (isSingleLegacyMode) {
        return res.status(404).json({ error: "Utilisateur introuvable" });
      }
    }
    if (results.length === 0 && isSingleLegacyMode) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }
    if (isSingleLegacyMode && results[0]) {
      return res.json(results[0]);
    }
    res.json({
      success: true,
      count: results.length,
      results
    });
  } catch (err) {
    console.error("Error in POST /friends:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/friends/:friendId", async (req, res) => {
  try {
    const userId = req.body.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const { friendId } = req.params;
    const { status = "accepted" } = req.body;
    await query(
      `UPDATE friends
       SET status = $1
       WHERE (user_id = $2 AND friend_id = $3) OR (user_id = $3 AND friend_id = $2)`,
      [status, userId, friendId]
    );
    if (status === "accepted") {
      const accepterRes = await query(`SELECT name FROM users WHERE id = $1`, [userId]);
      const accepterName = accepterRes.rows[0]?.name || "Un ami";
      const notifMsg = `${accepterName} a accept\xE9 votre demande d'ami.`;
      const existingNotif = await query(
        `SELECT id FROM notifications WHERE user_id = $1 AND type = 'friend' AND message = $2`,
        [friendId, notifMsg]
      );
      if (existingNotif.rows.length === 0) {
        const notifId = `notif-${Date.now()}`;
        await query(
          `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read)
           VALUES ($1, $2, 'friend', 'Demande d''ami accept\xE9e', $3, NOW(), false)`,
          [notifId, friendId, notifMsg]
        );
        realtimeBroadcaster.broadcast({
          type: "notification:created",
          userId: friendId,
          data: {
            id: notifId,
            userId: friendId,
            type: "friend",
            title: "Demande d'ami accept\xE9e",
            message: notifMsg,
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            read: false
          }
        });
      }
    }
    realtimeBroadcaster.broadcast({
      type: "friend:updated",
      userId,
      data: { userId, friendId, status }
    });
    realtimeBroadcaster.broadcast({
      type: "friend:updated",
      userId: friendId,
      data: { userId, friendId, status }
    });
    realtimeBroadcaster.broadcast({
      type: "friend:updated",
      data: { userId, friendId, status }
    });
    res.json({ success: true, friendId, status });
  } catch (err) {
    console.error("Error in PUT /friends/:friendId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/friends/:friendId", async (req, res) => {
  try {
    const userId = req.query.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const { friendId } = req.params;
    await query(
      `DELETE FROM friends
       WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [userId, friendId]
    );
    realtimeBroadcaster.broadcast({
      type: "friend:deleted",
      userId,
      data: { userId, friendId }
    });
    realtimeBroadcaster.broadcast({
      type: "friend:deleted",
      userId: friendId,
      data: { userId, friendId }
    });
    realtimeBroadcaster.broadcast({
      type: "friend:deleted",
      data: { userId, friendId }
    });
    res.json({ success: true, friendId });
  } catch (err) {
    console.error("Error in DELETE /friends/:friendId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/groups", async (req, res) => {
  try {
    const userId = req.query.userId;
    let groupsSql = `
      SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
      FROM groups g
    `;
    const params = [];
    if (userId) {
      groupsSql += `
        JOIN group_members gm ON g.id = gm.group_id
        WHERE gm.user_id = $1
      `;
      params.push(userId);
    }
    groupsSql += ` ORDER BY g.created_at ASC`;
    const groupsRes = await query(groupsSql, params);
    if (groupsRes.rows.length === 0) {
      return res.json([]);
    }
    const groupIds = groupsRes.rows.map((g) => g.id);
    const membersRes = await query(
      `SELECT gm.group_id as "groupId", u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.avatar, u.shares, gm.role,
              COALESCE(u.is_deleted, false) as "isDeleted"
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = ANY($1::text[])
         AND COALESCE(u.is_deleted, false) = false
         AND NOT (u.name ILIKE 'Utilisateur%supprim%')
       ORDER BY gm.joined_at ASC`,
      [groupIds]
    );
    const membersByGroup = {};
    for (const m of membersRes.rows) {
      if (!membersByGroup[m.groupId]) {
        membersByGroup[m.groupId] = [];
      }
      const uid = m.userId || m.id;
      const alreadyInList = membersByGroup[m.groupId].some(
        (existing) => (existing.userId || existing.id) === uid
      );
      if (!alreadyInList) {
        membersByGroup[m.groupId].push({
          id: m.id,
          userId: m.userId,
          firstName: m.firstName,
          lastName: m.lastName,
          name: m.name.trim(),
          username: m.handle,
          handle: m.handle,
          avatar_url: m.avatar,
          avatar: m.avatar,
          shares: m.shares,
          role: m.role,
          isVirtual: Boolean((m.id || "").startsWith("user-virt-") || (m.userId || "").startsWith("user-virt-"))
        });
      }
    }
    const fullGroups = groupsRes.rows.map((g) => ({
      ...g,
      members: membersByGroup[g.id] || []
    }));
    res.json(fullGroups);
  } catch (err) {
    console.error("Error in GET /groups:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get(["/groups/:id", "/groups/preview/:id", "/groups/:id/preview"], async (req, res) => {
  try {
    const { id } = req.params;
    const cleanId = id.replace(/^group-/, "");
    const altGroupId = `group-${cleanId}`;
    const groupRes = await query(
      `SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
       FROM groups g
       WHERE g.id = $1 OR g.id = $2 OR g.id = $3`,
      [id, cleanId, altGroupId]
    );
    if (groupRes.rows.length === 0) {
      return res.status(404).json({ error: "Groupe introuvable" });
    }
    const group = groupRes.rows[0];
    const actualGroupId = group.id;
    const membersRes = await query(
      `SELECT gm.group_id as "groupId", u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.avatar, u.shares, gm.role,
              COALESCE(u.is_deleted, false) as "isDeleted",
              CASE WHEN (u.id LIKE 'user-virt-%' OR gm.user_id LIKE 'user-virt-%') THEN true ELSE false END as "isVirtual"
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
         AND COALESCE(u.is_deleted, false) = false
         AND NOT (u.name ILIKE 'Utilisateur%supprim%')
       ORDER BY gm.joined_at ASC`,
      [actualGroupId]
    );
    const members = membersRes.rows.map((m) => {
      const isVirt = Boolean(m.isVirtual || (m.id || "").startsWith("user-virt-") || (m.userId || "").startsWith("user-virt-"));
      return {
        id: m.id,
        userId: m.userId,
        firstName: m.firstName,
        lastName: m.lastName,
        name: m.name.trim(),
        username: m.handle,
        handle: m.handle,
        avatar_url: m.avatar,
        avatar: m.avatar,
        shares: m.shares,
        role: m.role,
        isVirtual: isVirt,
        isDeleted: Boolean(m.isDeleted)
      };
    });
    const virtualMembers = members.filter(
      (m) => m.isVirtual && !m.isDeleted && !m.name.toLowerCase().includes("utilisateur supprim\xE9")
    );
    res.json({
      ...group,
      currency: "EUR",
      members,
      virtualMembers
    });
  } catch (err) {
    console.error("Error in GET /groups/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups", async (req, res) => {
  try {
    const { name, description, coverImage, creatorId, invitedFriendIds = [] } = req.body;
    if (!creatorId || creatorId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const groupId = `group-${Date.now()}`;
    await query(
      `INSERT INTO groups (id, name, description, cover_image, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [
        groupId,
        name || "Nouveau Groupe",
        description || "",
        coverImage || "https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=1000&auto=format&fit=crop&q=80"
      ]
    );
    await query(
      `INSERT INTO group_members (group_id, user_id, role, joined_at)
       VALUES ($1, $2, 'admin', NOW())`,
      [groupId, creatorId]
    );
    for (const fId of invitedFriendIds) {
      await query(
        `INSERT INTO group_members (group_id, user_id, role, joined_at)
         VALUES ($1, $2, 'member', NOW())
         ON CONFLICT DO NOTHING`,
        [groupId, fId]
      );
    }
    const creatorRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [creatorId]
    );
    const creator = creatorRes.rows[0];
    const authorName = creator?.name || "Un ami";
    const groupName = name || "Nouveau Groupe";
    for (const fId of invitedFriendIds) {
      if (fId && fId !== creatorId && !fId.startsWith("user-virt-")) {
        const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const notifMessage = `${authorName} vous a ajout\xE9 au groupe ${groupName}`;
        await query(
          `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
           VALUES ($1, $2, 'group', 'Nouveau groupe', $3, NOW(), false, $4)`,
          [notifId, fId, notifMessage, groupId]
        );
        realtimeBroadcaster.broadcast({
          type: "notification:created",
          userId: fId,
          data: {
            id: notifId,
            userId: fId,
            type: "group",
            title: "Nouveau groupe",
            message: notifMessage,
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            read: false,
            groupId
          }
        });
      }
    }
    const membersRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.handle as "username", u.avatar, u.avatar as "avatar_url", u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1`,
      [groupId]
    );
    const createdGroup = {
      id: groupId,
      name,
      description,
      coverImage,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      members: membersRes.rows
    };
    realtimeBroadcaster.broadcast({
      type: "group:created",
      groupId,
      data: createdGroup
    });
    res.json(createdGroup);
  } catch (err) {
    console.error("Error in POST /groups:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups/:id/members", async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, role = "member", authorId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }
    if (!authorId || authorId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    await query(
      `INSERT INTO group_members (group_id, user_id, role, joined_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (group_id, user_id) DO UPDATE SET role = EXCLUDED.role, joined_at = NOW()`,
      [id, userId, role]
    );
    const memberRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.avatar, u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1 AND gm.user_id = $2`,
      [id, userId]
    );
    const memberData = memberRes.rows[0] || { success: true, groupId: id, userId, role };
    const groupInfoRes = await query(`SELECT name FROM groups WHERE id = $1`, [id]);
    const groupName = groupInfoRes.rows[0]?.name || "Groupe";
    const authorRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [authorId]
    );
    const author = authorRes.rows[0];
    const authorName = author?.name || "Un membre";
    const newMemberUserRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [userId]
    );
    const newMemberUser = newMemberUserRes.rows[0];
    const newMemberName = newMemberUser?.name || "Un nouveau membre";
    if (!userId.startsWith("user-virt-") && userId !== authorId) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifMessage = `Vous avez \xE9t\xE9 ajout\xE9 au groupe ${groupName} par ${authorName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', 'Ajout au groupe', $3, NOW(), false, $4)`,
        [notifId, userId, notifMessage, id]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId,
        data: {
          id: notifId,
          userId,
          type: "group",
          title: "Ajout au groupe",
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false,
          groupId: id
        }
      });
    }
    const otherMembersRes = await query(
      `SELECT gm.user_id 
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1 
         AND gm.user_id != $2
         AND gm.user_id != $3
         AND COALESCE(u.is_deleted, false) = false
         AND NOT gm.user_id LIKE 'user-virt-%'`,
      [id, userId, authorId]
    );
    for (const om of otherMembersRes.rows) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifMessage = `${newMemberName} a \xE9t\xE9 ajout\xE9 au groupe ${groupName} par ${authorName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', 'Nouveau membre', $3, NOW(), false, $4)`,
        [notifId, om.user_id, notifMessage, id]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId: om.user_id,
        data: {
          id: notifId,
          userId: om.user_id,
          type: "group",
          title: "Nouveau membre",
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false,
          groupId: id
        }
      });
    }
    const updatedGroupRes = await query(
      `SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
       FROM groups g WHERE g.id = $1`,
      [id]
    );
    const allMembersRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.handle as "username", u.avatar, u.avatar as "avatar_url", u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
         AND COALESCE(u.is_deleted, false) = false
         AND NOT (u.name ILIKE 'Utilisateur%supprim%')
       ORDER BY gm.joined_at ASC`,
      [id]
    );
    const fullGroup = {
      ...updatedGroupRes.rows[0],
      members: allMembersRes.rows
    };
    realtimeBroadcaster.broadcast({
      type: "group:updated",
      groupId: id,
      data: fullGroup
    });
    realtimeBroadcaster.broadcast({
      type: "group:member_added",
      groupId: id,
      data: { groupId: id, member: memberData }
    });
    res.json(memberData);
  } catch (err) {
    console.error("Error in POST /groups/:id/members:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups/:id/virtual-member", async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const { firstName, name, avatar = "/Avatar_Lapin.jpg", shares = 1 } = req.body;
    const trimmedFirstName = (firstName || name || "Invit\xE9").trim();
    if (!trimmedFirstName) {
      return res.status(400).json({ error: "Le pr\xE9nom du participant est requis" });
    }
    const virtualUserId = `user-virt-${crypto2.randomUUID()}`;
    const cleanPrefix = trimmedFirstName.toLowerCase().replace(/[^a-z0-9]/g, "") || "invite";
    const randomHandle = `@${cleanPrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const dummyEmail = `${virtualUserId}@outlys.local`;
    await query(
      `INSERT INTO users (id, name, email, handle, avatar, shares, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [virtualUserId, trimmedFirstName, dummyEmail, randomHandle, avatar, shares || 1]
    );
    await query(
      `INSERT INTO group_members (group_id, user_id, role, joined_at)
       VALUES ($1, $2, 'member', NOW())`,
      [groupId, virtualUserId]
    );
    const memberData = {
      id: virtualUserId,
      userId: virtualUserId,
      firstName: trimmedFirstName,
      lastName: "",
      name: trimmedFirstName,
      handle: randomHandle,
      avatar,
      shares: shares || 1,
      role: "member",
      isVirtual: true
    };
    const updatedGroupRes = await query(
      `SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
       FROM groups g WHERE g.id = $1`,
      [groupId]
    );
    const allMembersRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.handle as "username", u.avatar, u.avatar as "avatar_url", u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
         AND COALESCE(u.is_deleted, false) = false
         AND NOT (u.name ILIKE 'Utilisateur%supprim%')
       ORDER BY gm.joined_at ASC`,
      [groupId]
    );
    const fullGroup = {
      ...updatedGroupRes.rows[0],
      members: allMembersRes.rows
    };
    realtimeBroadcaster.broadcast({
      type: "group:updated",
      groupId,
      data: fullGroup
    });
    realtimeBroadcaster.broadcast({
      type: "group:member_added",
      groupId,
      data: { groupId, member: memberData }
    });
    res.json(memberData);
  } catch (err) {
    console.error("Error in POST /groups/:id/virtual-member:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups/:id/merge-member", async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const { virtualUserId, targetUserId, role = "member" } = req.body;
    if (!virtualUserId || !targetUserId) {
      return res.status(400).json({ error: "virtualUserId et targetUserId sont requis" });
    }
    const targetUserRes = await query(
      `SELECT id, name, name as "firstName", '' as "lastName", email, handle, avatar, shares FROM users WHERE id = $1`,
      [targetUserId]
    );
    if (targetUserRes.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur cible introuvable" });
    }
    const targetUser = targetUserRes.rows[0];
    await query(
      `INSERT INTO group_members (group_id, user_id, role, joined_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (group_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [groupId, targetUserId, role]
    );
    await query(
      `UPDATE expenses
       SET paid_by_id = $1
       WHERE group_id = $2 AND paid_by_id = $3`,
      [targetUserId, groupId, virtualUserId]
    );
    const expensesRes = await query(
      `SELECT id, participant_ids as "participantIds", shares_snapshot as "sharesSnapshot"
       FROM expenses
       WHERE group_id = $1`,
      [groupId]
    );
    for (const exp of expensesRes.rows) {
      let partIds = Array.isArray(exp.participantIds) ? exp.participantIds : [];
      let sharesSnap = exp.sharesSnapshot && typeof exp.sharesSnapshot === "object" ? exp.sharesSnapshot : {};
      let changed = false;
      if (partIds.includes(virtualUserId)) {
        partIds = partIds.map((id) => id === virtualUserId ? targetUserId : id);
        partIds = [...new Set(partIds)];
        changed = true;
      }
      if (sharesSnap[virtualUserId] !== void 0) {
        const virtualShare = sharesSnap[virtualUserId];
        delete sharesSnap[virtualUserId];
        if (sharesSnap[targetUserId] === void 0) {
          sharesSnap[targetUserId] = virtualShare;
        }
        changed = true;
      }
      if (changed) {
        await query(
          `UPDATE expenses
           SET participant_ids = $1, shares_snapshot = $2
           WHERE id = $3`,
          [JSON.stringify(partIds), JSON.stringify(sharesSnap), exp.id]
        );
      }
    }
    await query(
      `UPDATE debt_settlements
       SET from_user_id = $1
       WHERE group_id = $2 AND from_user_id = $3`,
      [targetUserId, groupId, virtualUserId]
    );
    await query(
      `UPDATE debt_settlements
       SET to_user_id = $1
       WHERE group_id = $2 AND to_user_id = $3`,
      [targetUserId, groupId, virtualUserId]
    );
    await query(
      `UPDATE logistics_tasks
       SET assigned_to_id = $1
       WHERE group_id = $2 AND assigned_to_id = $3`,
      [targetUserId, groupId, virtualUserId]
    );
    await query(
      `UPDATE event_rsvps
       SET user_id = $1
       WHERE user_id = $2 AND event_id IN (SELECT id FROM events WHERE group_id = $3)`,
      [targetUserId, virtualUserId, groupId]
    );
    await query(
      `DELETE FROM group_members
       WHERE group_id = $1 AND user_id = $2`,
      [groupId, virtualUserId]
    );
    if (virtualUserId.startsWith("user-virt-")) {
      await query(`DELETE FROM users WHERE id = $1`, [virtualUserId]);
    }
    const memberData = {
      id: targetUser.id,
      userId: targetUser.id,
      firstName: targetUser.name || targetUser.firstName || "Membre",
      lastName: "",
      name: targetUser.name || targetUser.firstName || "Membre",
      handle: targetUser.handle,
      avatar: targetUser.avatar,
      shares: targetUser.shares || 1,
      role,
      isVirtual: false
    };
    const updatedExpensesRes = await query(
      `SELECT e.id, e.group_id as "groupId", e.title, e.amount::float as amount,
              e.paid_by_id as "paidById",
              COALESCE(u.name, 'Utilisateur supprim\xE9') as "paidByName",
              COALESCE(u.avatar, '') as "paidByAvatar",
              e.category, e.date::text as date,
              e.split_mode as "splitMode",
              COALESCE(e.participant_ids, '[]'::jsonb) as "participantIds",
              COALESCE(e.shares_snapshot, '{}'::jsonb) as "sharesSnapshot",
              e.created_at as "createdAt"
       FROM expenses e
       LEFT JOIN users u ON e.paid_by_id = u.id
       WHERE e.group_id = $1
       ORDER BY e.date DESC, e.created_at DESC`,
      [groupId]
    );
    const updatedSettlementsRes = await query(
      `SELECT s.id, s.group_id as "groupId", s.from_user_id as "fromUserId", s.to_user_id as "toUserId",
              s.amount::float as amount, s.status, s.settled_at as "settledAt",
              s.created_at as "createdAt", s.updated_at as "updatedAt",
              COALESCE(u1.name, 'Utilisateur supprim\xE9') as "fromUserFirstName",
              '' as "fromUserLastName",
              COALESCE(u1.name, 'Utilisateur supprim\xE9') as "fromUserName",
              COALESCE(u1.avatar, '') as "fromUserAvatar",
              COALESCE(u2.name, 'Utilisateur supprim\xE9') as "toUserFirstName",
              '' as "toUserLastName",
              COALESCE(u2.name, 'Utilisateur supprim\xE9') as "toUserName",
              COALESCE(u2.avatar, '') as "toUserAvatar"
       FROM debt_settlements s
       LEFT JOIN users u1 ON s.from_user_id = u1.id
       LEFT JOIN users u2 ON s.to_user_id = u2.id
       WHERE s.group_id = $1
       ORDER BY COALESCE(s.settled_at, s.updated_at, s.created_at) DESC`,
      [groupId]
    );
    realtimeBroadcaster.broadcast({
      type: "group:member_merged",
      groupId,
      data: {
        groupId,
        virtualUserId,
        targetUserId,
        member: memberData,
        expenses: updatedExpensesRes.rows,
        settlements: updatedSettlementsRes.rows
      }
    });
    res.json({
      success: true,
      groupId,
      virtualUserId,
      targetUserId,
      member: memberData,
      expenses: updatedExpensesRes.rows,
      settlements: updatedSettlementsRes.rows
    });
  } catch (err) {
    console.error("Error in POST /groups/:id/merge-member:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/groups/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, coverImage, authorId } = req.body;
    if (!authorId || authorId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const existingRes = await query(`SELECT id, name, description, cover_image FROM groups WHERE id = $1`, [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: "Groupe introuvable" });
    }
    const current = existingRes.rows[0];
    const newName = name !== void 0 ? name.trim() : current.name;
    const newDesc = description !== void 0 ? description : current.description;
    const newCover = coverImage !== void 0 ? coverImage : current.cover_image;
    await query(
      `UPDATE groups
       SET name = $1, description = $2, cover_image = $3
       WHERE id = $4`,
      [newName, newDesc, newCover, id]
    );
    const authorRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [authorId]
    );
    const author = authorRes.rows[0];
    const authorName = author?.name || "Un membre";
    const membersToNotifyRes = await query(
      `SELECT gm.user_id 
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
         AND gm.user_id != $2
         AND COALESCE(u.is_deleted, false) = false
         AND NOT gm.user_id LIKE 'user-virt-%'`,
      [id, authorId]
    );
    for (const m of membersToNotifyRes.rows) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifMessage = `Le groupe ${newName} a \xE9t\xE9 modifi\xE9 par ${authorName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', 'Groupe modifi\xE9', $3, NOW(), false, $4)`,
        [notifId, m.user_id, notifMessage, id]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId: m.user_id,
        data: {
          id: notifId,
          userId: m.user_id,
          type: "group",
          title: "Groupe modifi\xE9",
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false,
          groupId: id
        }
      });
    }
    const updatedRes = await query(
      `SELECT id, name, description, cover_image as "coverImage", created_at as "createdAt"
       FROM groups
       WHERE id = $1`,
      [id]
    );
    const membersRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.avatar, u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1`,
      [id]
    );
    const updatedGroup = {
      ...updatedRes.rows[0],
      members: membersRes.rows
    };
    realtimeBroadcaster.broadcast({
      type: "group:updated",
      groupId: id,
      data: updatedGroup
    });
    res.json(updatedGroup);
  } catch (err) {
    console.error("Error in PUT /groups/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups/:id/invite", async (req, res) => {
  try {
    const { id: groupId } = req.params;
    const { emails, email, toEmail, senderName, senderId } = req.body;
    if (!senderId || senderId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const rawEmails = Array.isArray(emails) ? emails : typeof email === "string" && email ? [email] : typeof toEmail === "string" && toEmail ? [toEmail] : [];
    const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const cleaned = rawEmails.map((e) => typeof e === "string" ? e.trim().toLowerCase() : "").filter((e) => EMAIL_REGEX.test(e));
    const uniqueEmails = [...new Set(cleaned)];
    if (uniqueEmails.length === 0) {
      return res.status(400).json({ error: "Veuillez renseigner au moins une adresse e-mail valide" });
    }
    const groupRes = await query(`SELECT id, name FROM groups WHERE id = $1`, [groupId]);
    const group = groupRes.rows[0];
    const groupName = group?.name || "Groupe";
    const senderRes = await query(`SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`, [senderId]);
    const sender = senderRes.rows[0];
    const resolvedSenderName = senderName || sender?.name || "Un ami";
    const appBaseUrl = getCleanAppUrl();
    const emailBatchPayload = [];
    const generatedInvitations = [];
    for (const targetEmail of uniqueEmails) {
      const invId = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const token = crypto2.randomUUID();
      await query(
        `INSERT INTO invitations (id, token, email, group_id, inviter_id, type, status, created_at)
         VALUES ($1, $2, $3, $4, $5, 'group', 'pending', NOW())`,
        [invId, token, targetEmail, groupId, senderId]
      );
      const inviteLink = buildAbsoluteEmailUrl(`/join/${groupId}?token=${token}`, getRequestAppUrl(req));
      emailBatchPayload.push({
        toEmail: targetEmail,
        senderName: resolvedSenderName,
        groupName,
        inviteLink,
        token
      });
      generatedInvitations.push({
        id: invId,
        token,
        email: targetEmail,
        groupId,
        inviteLink
      });
    }
    const sendResult = await emailService.sendBatchInvitations(emailBatchPayload);
    realtimeBroadcaster.broadcast({
      type: "group:invitations_sent",
      groupId,
      data: { groupId, count: uniqueEmails.length, emails: uniqueEmails }
    });
    res.json({
      success: true,
      count: uniqueEmails.length,
      results: sendResult.results,
      invitations: generatedInvitations
    });
  } catch (err) {
    console.error("Error in POST /groups/:id/invite:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/groups/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const authorId = req.query.authorId?.trim() || req.body?.authorId?.trim() || req.query.userId?.trim() || req.body?.userId?.trim();
    if (!authorId || authorId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const groupRes = await query(`SELECT name FROM groups WHERE id = $1`, [id]);
    const groupName = groupRes.rows[0]?.name || "Groupe";
    const authorRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [authorId]
    );
    const author = authorRes.rows[0];
    const authorName = author?.name || "Un administrateur";
    const membersRes = await query(
      `SELECT gm.user_id 
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1 
         AND gm.user_id != $2
         AND COALESCE(u.is_deleted, false) = false
         AND NOT gm.user_id LIKE 'user-virt-%'`,
      [id, authorId]
    );
    for (const m of membersRes.rows) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifMessage = `Le groupe ${groupName} a \xE9t\xE9 supprim\xE9 par ${authorName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', 'Groupe supprim\xE9', $3, NOW(), false, NULL)`,
        [notifId, m.user_id, notifMessage]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId: m.user_id,
        data: {
          id: notifId,
          userId: m.user_id,
          type: "group",
          title: "Groupe supprim\xE9",
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false
        }
      });
    }
    await query(`DELETE FROM groups WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "group:deleted",
      groupId: id,
      data: { groupId: id }
    });
    res.json({ success: true, groupId: id });
  } catch (err) {
    console.error("Error in DELETE /groups/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/groups/:id/members/:userId", async (req, res) => {
  try {
    const { id: groupId, userId } = req.params;
    const authorId = req.query.authorId?.trim() || req.body?.authorId?.trim() || req.query.userId?.trim() || req.body?.userId?.trim();
    if (!authorId || authorId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const groupInfoRes = await query(`SELECT name FROM groups WHERE id = $1`, [groupId]);
    const groupName = groupInfoRes.rows[0]?.name || "Groupe";
    const authorRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [authorId]
    );
    const author = authorRes.rows[0];
    const authorName = author?.name || "Un administrateur";
    const removedUserInfoRes = await query(
      `SELECT name, name as "firstName", '' as "lastName" FROM users WHERE id = $1`,
      [userId]
    );
    const removedUser = removedUserInfoRes.rows[0];
    const removedMemberName = removedUser?.name || "Un membre";
    const memberRoleRes = await query(
      `SELECT role FROM group_members WHERE group_id = $1 AND user_id = $2`,
      [groupId, userId]
    );
    const wasAdmin = memberRoleRes.rows[0]?.role === "admin";
    const existingDeletedRes = await query(
      `SELECT DISTINCT u.name
       FROM users u
       WHERE (
         u.id IN (SELECT paid_by_id FROM expenses WHERE group_id = $1)
         OR u.id IN (SELECT from_user_id FROM debt_settlements WHERE group_id = $1)
         OR u.id IN (SELECT to_user_id FROM debt_settlements WHERE group_id = $1)
         OR (u.name ILIKE 'Utilisateur%supprim%')
         OR u.is_deleted = TRUE
       ) AND (
         (u.name ILIKE 'Utilisateur%supprim%')
         OR u.is_deleted = TRUE
       )`,
      [groupId]
    );
    let maxDeletedNum = 0;
    for (const r of existingDeletedRes.rows) {
      const fullName = r.name || "";
      const match = fullName.match(/Utilisateur\s+supprimé(?:\s+(\d+))?/i);
      if (match) {
        const num = match[1] ? parseInt(match[1], 10) : 1;
        if (num > maxDeletedNum) {
          maxDeletedNum = num;
        }
      }
    }
    const nextDeletedNum = maxDeletedNum + 1;
    const deletedName = `Utilisateur supprim\xE9 ${nextDeletedNum}`;
    const deletedHandle = `deleted_${Date.now()}_${Math.random().toString(36).substring(2, 7)}_${Math.random().toString(36).substring(2, 7)}`;
    const isRealUser = !userId.startsWith("user-virt-");
    const isVoluntaryLeave = userId === authorId;
    if (isRealUser && !isVoluntaryLeave) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifMessage = `Vous avez \xE9t\xE9 retir\xE9 du groupe ${groupName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', 'Retrait du groupe', $3, NOW(), false, NULL)`,
        [notifId, userId, notifMessage]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId,
        data: {
          id: notifId,
          userId,
          type: "group",
          title: "Retrait du groupe",
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false
        }
      });
    }
    const remainingMembersToNotify = await query(
      `SELECT gm.user_id 
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1 
         AND gm.user_id != $2
         AND gm.user_id != $3
         AND COALESCE(u.is_deleted, false) = false
         AND NOT gm.user_id LIKE 'user-virt-%'`,
      [groupId, userId, authorId]
    );
    for (const rm of remainingMembersToNotify.rows) {
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const notifTitle = isVoluntaryLeave ? "D\xE9part du groupe" : "Membre retir\xE9";
      const notifMessage = isVoluntaryLeave ? `${authorName} a quitt\xE9 le groupe ${groupName}` : `${removedMemberName} a \xE9t\xE9 retir\xE9 du groupe ${groupName}`;
      await query(
        `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read, group_id)
         VALUES ($1, $2, 'group', $3, $4, NOW(), false, $5)`,
        [notifId, rm.user_id, notifTitle, notifMessage, groupId]
      );
      realtimeBroadcaster.broadcast({
        type: "notification:created",
        userId: rm.user_id,
        data: {
          id: notifId,
          userId: rm.user_id,
          type: "group",
          title: notifTitle,
          message: notifMessage,
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          read: false,
          groupId
        }
      });
    }
    if (isRealUser) {
      const userRes = await query(
        `SELECT id, shares FROM users WHERE id = $1`,
        [userId]
      );
      const user = userRes.rows[0] || {};
      const frozenShares = user.shares || 1;
      const virtualUserId = `user-virt-del-${crypto2.randomUUID()}`;
      const dummyEmail = `${virtualUserId}@outlys.local`;
      await query(
        `INSERT INTO users (id, name, email, handle, avatar, shares, is_deleted, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW())`,
        [virtualUserId, deletedName, dummyEmail, deletedHandle, "/Avatar_Herisson.jpg", frozenShares]
      );
      await query(
        `UPDATE expenses
         SET paid_by_id = $1
         WHERE group_id = $2 AND paid_by_id = $3`,
        [virtualUserId, groupId, userId]
      );
      const allExpensesRes = await query(
        `SELECT id, participant_ids as "participantIds", shares_snapshot as "sharesSnapshot" FROM expenses WHERE group_id = $1`,
        [groupId]
      );
      for (const exp of allExpensesRes.rows) {
        let partIds = Array.isArray(exp.participantIds) ? exp.participantIds : [];
        let sharesSnap = exp.sharesSnapshot && typeof exp.sharesSnapshot === "object" ? exp.sharesSnapshot : {};
        let changed = false;
        if (partIds.includes(userId)) {
          partIds = partIds.map((id) => id === userId ? virtualUserId : id);
          partIds = [...new Set(partIds)];
          changed = true;
        }
        if (sharesSnap[userId] !== void 0) {
          const userShare = sharesSnap[userId];
          delete sharesSnap[userId];
          if (sharesSnap[virtualUserId] === void 0) {
            sharesSnap[virtualUserId] = userShare;
          }
          changed = true;
        }
        if (changed) {
          await query(
            `UPDATE expenses
             SET participant_ids = $1, shares_snapshot = $2
             WHERE id = $3`,
            [JSON.stringify(partIds), JSON.stringify(sharesSnap), exp.id]
          );
        }
      }
      await query(
        `UPDATE debt_settlements
         SET from_user_id = $1
         WHERE group_id = $2 AND from_user_id = $3`,
        [virtualUserId, groupId, userId]
      );
      await query(
        `UPDATE debt_settlements
         SET to_user_id = $1
         WHERE group_id = $2 AND to_user_id = $3`,
        [virtualUserId, groupId, userId]
      );
      await query(
        `UPDATE logistics_tasks
         SET assigned_to_id = $1
         WHERE group_id = $2 AND assigned_to_id = $3`,
        [virtualUserId, groupId, userId]
      );
      await query(
        `UPDATE event_rsvps
         SET user_id = $1
         WHERE user_id = $2 AND event_id IN (SELECT id FROM events WHERE group_id = $3)`,
        [virtualUserId, userId, groupId]
      );
      await query(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`, [groupId, userId]);
    } else {
      await query(
        `UPDATE users
         SET name = $1, handle = $2, is_deleted = TRUE
         WHERE id = $3`,
        [deletedName, deletedHandle, userId]
      );
      await query(`DELETE FROM group_members WHERE group_id = $1 AND user_id = $2`, [groupId, userId]);
    }
    const expRes = await query(
      `SELECT e.id, e.group_id as "groupId", e.title, e.amount::float as amount,
              e.paid_by_id as "paidById",
              COALESCE(u.name, 'Utilisateur supprim\xE9') as "paidByName",
              COALESCE(u.avatar, '') as "paidByAvatar",
              e.category, e.date::text as date,
              e.split_mode as "splitMode",
              COALESCE(e.participant_ids, '[]'::jsonb) as "participantIds",
              COALESCE(e.shares_snapshot, '{}'::jsonb) as "sharesSnapshot",
              e.created_at as "createdAt"
       FROM expenses e
       LEFT JOIN users u ON e.paid_by_id = u.id
       WHERE e.group_id = $1
       ORDER BY e.date DESC, e.created_at DESC`,
      [groupId]
    );
    const updatedExpenses = expRes.rows;
    const settRes = await query(
      `SELECT s.id, s.group_id as "groupId", s.from_user_id as "fromUserId", s.to_user_id as "toUserId",
              s.amount::float as amount, s.status, s.settled_at as "settledAt",
              s.created_at as "createdAt", s.updated_at as "updatedAt",
              COALESCE(u1.name, 'Utilisateur supprim\xE9') as "fromUserFirstName",
              '' as "fromUserLastName",
              COALESCE(u1.name, 'Utilisateur supprim\xE9') as "fromUserName",
              COALESCE(u1.avatar, '') as "fromUserAvatar",
              COALESCE(u2.name, 'Utilisateur supprim\xE9') as "toUserFirstName",
              '' as "toUserLastName",
              COALESCE(u2.name, 'Utilisateur supprim\xE9') as "toUserName",
              COALESCE(u2.avatar, '') as "toUserAvatar"
       FROM debt_settlements s
       LEFT JOIN users u1 ON s.from_user_id = u1.id
       LEFT JOIN users u2 ON s.to_user_id = u2.id
       WHERE s.group_id = $1
       ORDER BY COALESCE(s.settled_at, s.updated_at, s.created_at) DESC`,
      [groupId]
    );
    const updatedSettlements = settRes.rows;
    if (wasAdmin) {
      const remainingAdmins = await query(
        `SELECT user_id FROM group_members WHERE group_id = $1 AND role = 'admin'`,
        [groupId]
      );
      if (remainingAdmins.rows.length === 0) {
        const nextAdminCandidate = await query(
          `SELECT gm.user_id 
           FROM group_members gm
           JOIN users u ON gm.user_id = u.id
           WHERE gm.group_id = $1 AND NOT gm.user_id LIKE 'user-virt-%' AND COALESCE(u.is_deleted, false) = false
           ORDER BY u.name ASC
           LIMIT 1`,
          [groupId]
        );
        if (nextAdminCandidate.rows.length > 0) {
          const newAdminId = nextAdminCandidate.rows[0].user_id;
          await query(
            `UPDATE group_members SET role = 'admin' WHERE group_id = $1 AND user_id = $2`,
            [groupId, newAdminId]
          );
        }
      }
    }
    const updatedGroupRes = await query(
      `SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
       FROM groups g WHERE g.id = $1`,
      [groupId]
    );
    const allMembersRes = await query(
      `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
              u.name, u.handle, u.avatar, u.shares, gm.role
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
         AND COALESCE(u.is_deleted, false) = false
         AND NOT (u.name ILIKE 'Utilisateur%supprim%')
       ORDER BY gm.joined_at ASC`,
      [groupId]
    );
    const fullGroup = {
      ...updatedGroupRes.rows[0],
      members: allMembersRes.rows
    };
    realtimeBroadcaster.broadcast({
      type: "group:updated",
      groupId,
      data: fullGroup
    });
    realtimeBroadcaster.broadcast({
      type: "group:member_removed",
      groupId,
      data: { groupId, userId, expenses: updatedExpenses, settlements: updatedSettlements }
    });
    res.json({
      success: true,
      groupId,
      userId,
      expenses: updatedExpenses,
      settlements: updatedSettlements
    });
  } catch (err) {
    console.error("Error in DELETE /groups/:id/members/:userId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/events", async (req, res) => {
  try {
    if (req.headers.accept?.includes("text/event-stream") || req.query.stream === "true") {
      return handleSseConnection(req, res);
    }
    await ensureLot70ASchema();
    const groupId = req.query.groupId;
    const userId = req.query.userId;
    let sql = `
      SELECT e.id, e.group_id as "groupId", e.title,
             e.start_datetime as "startDateTime",
             e.end_datetime as "endDateTime",
             e.location, e.gps_url as "gpsUrl",
             e.description, e.banner_image as "bannerImage", e.organizer_id as "organizerId",
             COALESCE(u.name, 'Organisateur') as "organizerName",
             COALESCE(u.avatar, '') as "organizerAvatar",
             e.reminder_24h as "reminder24h",
             e.public_rsvp_token as "publicRsvpToken"
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
    `;
    const params = [];
    if (groupId) {
      sql += ` WHERE e.group_id = $1`;
      params.push(groupId);
    } else if (userId) {
      sql += ` WHERE e.group_id IN (SELECT group_id FROM group_members WHERE user_id = $1)`;
      params.push(userId);
    }
    sql += ` ORDER BY e.start_datetime ASC`;
    const eventsRes = await query(sql, params);
    let rsvpRes = { rows: [] };
    let carpoolsRes = { rows: [] };
    let playlistsRes = { rows: [] };
    let scheduleRes = { rows: [] };
    if (eventsRes.rows.length > 0) {
      const eventIds = eventsRes.rows.map((ev) => ev.id);
      const [rRes, cRes, pRes, sRes] = await Promise.all([
        query(
          `SELECT event_id as "eventId", user_id as "userId", status FROM event_rsvps WHERE event_id = ANY($1)`,
          [eventIds]
        ),
        query(
          `SELECT id, event_id as "eventId", group_id as "groupId", driver_id as "driverId",
                  driver_name as "driverName", driver_avatar as "driverAvatar",
                  car_label as "carLabel", departure_location as "departureLocation",
                  seats_total as "seatsTotal", COALESCE(passengers, '[]'::jsonb) as passengers,
                  notes, created_at as "createdAt"
           FROM event_carpools
           WHERE event_id = ANY($1)
           ORDER BY created_at ASC`,
          [eventIds]
        ).catch(() => ({ rows: [] })),
        query(
          `SELECT id, event_id as "eventId", group_id as "groupId", title, url, platform,
                  added_by_id as "addedById", added_by_name as "addedByName", created_at as "createdAt"
           FROM event_playlists
           WHERE event_id = ANY($1)
           ORDER BY created_at ASC`,
          [eventIds]
        ).catch(() => ({ rows: [] })),
        query(
          `SELECT id, event_id as "eventId", group_id as "groupId", title,
                  item_date as "date", item_time as "time", location, note,
                  added_by_id as "addedById", added_by_name as "addedByName",
                  created_at as "createdAt", updated_at as "updatedAt"
           FROM event_schedule_items
           WHERE event_id = ANY($1)
           ORDER BY
             CASE WHEN COALESCE(TRIM(item_date), '') = '' THEN 1 ELSE 0 END ASC,
             item_date ASC,
             CASE WHEN COALESCE(TRIM(item_time), '') = '' THEN 1 ELSE 0 END ASC,
             item_time ASC,
             created_at ASC`,
          [eventIds]
        ).catch(() => ({ rows: [] }))
      ]);
      rsvpRes = rRes;
      carpoolsRes = cRes;
      playlistsRes = pRes;
      scheduleRes = sRes;
    }
    const rsvpByEvent = {};
    for (const r of rsvpRes.rows) {
      if (!rsvpByEvent[r.eventId]) rsvpByEvent[r.eventId] = {};
      rsvpByEvent[r.eventId][r.userId] = r.status;
    }
    const carpoolsByEvent = {};
    for (const c of carpoolsRes.rows) {
      if (!carpoolsByEvent[c.eventId]) carpoolsByEvent[c.eventId] = [];
      carpoolsByEvent[c.eventId].push({
        ...c,
        seatsTotal: Number(c.seatsTotal) || 1,
        passengers: Array.isArray(c.passengers) ? c.passengers : [],
        createdAt: toIsoDateString(c.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    const playlistsByEvent = {};
    for (const p of playlistsRes.rows) {
      if (!playlistsByEvent[p.eventId]) playlistsByEvent[p.eventId] = [];
      playlistsByEvent[p.eventId].push({
        ...p,
        createdAt: toIsoDateString(p.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    const scheduleByEvent = {};
    for (const s of scheduleRes.rows) {
      if (!scheduleByEvent[s.eventId]) scheduleByEvent[s.eventId] = [];
      scheduleByEvent[s.eventId].push({
        ...s,
        date: s.date || "",
        time: s.time || "",
        location: s.location || "",
        note: s.note || "",
        createdAt: toIsoDateString(s.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: toIsoDateString(s.updatedAt) || void 0
      });
    }
    const fullEvents = eventsRes.rows.map((ev) => ({
      ...ev,
      startDateTime: toIsoDateString(ev.startDateTime) || "",
      endDateTime: toIsoDateString(ev.endDateTime) || void 0,
      publicRsvpToken: ev.publicRsvpToken || void 0,
      rsvp: rsvpByEvent[ev.id] || {},
      carpools: carpoolsByEvent[ev.id] || [],
      playlists: playlistsByEvent[ev.id] || [],
      scheduleItems: scheduleByEvent[ev.id] || []
    }));
    res.json(fullEvents);
  } catch (err) {
    console.error("Error in GET /events:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/events", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const {
      groupId,
      title,
      startDateTime,
      endDateTime,
      location,
      gpsUrl,
      description,
      bannerImage,
      organizerId,
      reminder24h = true,
      rsvp = {},
      duplicateFromEventId
    } = req.body;
    if (!organizerId || organizerId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const rawStart = startDateTime || req.body.start_datetime || req.body.startDate || req.body.date;
    const rawEnd = endDateTime || req.body.end_datetime || req.body.endDate || null;
    const normalizedStart = toIsoDateString(rawStart);
    const normalizedEnd = toIsoDateString(rawEnd);
    if (!normalizedStart) {
      return res.status(400).json({ error: "La date de d\xE9but est requise et doit \xEAtre valide." });
    }
    const eventId = `evt-${Date.now()}`;
    const publicRsvpToken = `rsvp-${crypto2.randomBytes(6).toString("hex")}`;
    await query(
      `INSERT INTO events (id, group_id, title, start_datetime, end_datetime, location, gps_url, description, banner_image, organizer_id, reminder_24h, public_rsvp_token)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        eventId,
        groupId,
        title,
        normalizedStart,
        normalizedEnd,
        location || "",
        gpsUrl || null,
        description || "",
        bannerImage || null,
        organizerId,
        reminder24h,
        publicRsvpToken
      ]
    );
    const initialRsvp = {
      [organizerId]: "going",
      ...rsvp
    };
    for (const [uId, st] of Object.entries(initialRsvp)) {
      await query(
        `INSERT INTO event_rsvps (event_id, user_id, status)
         VALUES ($1, $2, $3)
         ON CONFLICT (event_id, user_id) DO UPDATE SET status = EXCLUDED.status`,
        [eventId, uId, st]
      );
    }
    const copiedTasks = [];
    const copiedPlaylists = [];
    const copiedScheduleItems = [];
    if (duplicateFromEventId && typeof duplicateFromEventId === "string") {
      const sourceTasksRes = await query(
        `SELECT title, quantity, category FROM logistics_tasks WHERE event_id = $1 ORDER BY created_at ASC`,
        [duplicateFromEventId]
      );
      for (let i = 0; i < sourceTasksRes.rows.length; i++) {
        const srcTask = sourceTasksRes.rows[i];
        const newTaskId = `task-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
        await query(
          `INSERT INTO logistics_tasks (id, group_id, event_id, title, quantity, assigned_to_id, completed, category, created_by, created_at)
           VALUES ($1, $2, $3, $4, $5, NULL, false, $6, $7, NOW())`,
          [newTaskId, groupId, eventId, srcTask.title, srcTask.quantity || "1", srcTask.category || "Mat\xE9riel", organizerId]
        );
        const taskObj = {
          id: newTaskId,
          groupId,
          eventId,
          title: srcTask.title,
          quantity: srcTask.quantity || "1",
          assignedToId: null,
          assignedToName: null,
          assignedToAvatar: null,
          completed: false,
          category: srcTask.category || "Mat\xE9riel",
          createdBy: organizerId,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        copiedTasks.push(taskObj);
        realtimeBroadcaster.broadcast({
          type: "task:created",
          groupId,
          data: taskObj
        });
      }
      const sourcePlaylistsRes = await query(
        `SELECT title, url, platform, added_by_name FROM event_playlists WHERE event_id = $1 ORDER BY created_at ASC`,
        [duplicateFromEventId]
      ).catch(() => ({ rows: [] }));
      for (let i = 0; i < sourcePlaylistsRes.rows.length; i++) {
        const srcPl = sourcePlaylistsRes.rows[i];
        const newPlId = `pl-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
        await query(
          `INSERT INTO event_playlists (id, event_id, group_id, title, url, platform, added_by_id, added_by_name, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
          [newPlId, eventId, groupId, srcPl.title, srcPl.url, srcPl.platform || detectMusicPlatform(srcPl.url), organizerId, srcPl.added_by_name || ""]
        );
        copiedPlaylists.push({
          id: newPlId,
          eventId,
          groupId,
          title: srcPl.title,
          url: srcPl.url,
          platform: srcPl.platform || detectMusicPlatform(srcPl.url),
          addedById: organizerId,
          addedByName: srcPl.added_by_name || "",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      const extractIsoDatePart = (val) => {
        const iso = toIsoDateString(val);
        if (iso && iso.length >= 10) return iso.slice(0, 10);
        const s = String(val || "").trim();
        return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : "";
      };
      const shiftYmdByDays = (ymd, deltaDays) => {
        const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return ymd;
        const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays));
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
        const d = String(dt.getUTCDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      };
      const ymdToUtcDay = (ymd) => {
        const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return null;
        return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 864e5);
      };
      const sourceEventRes = await query(
        `SELECT start_datetime FROM events WHERE id = $1 LIMIT 1`,
        [duplicateFromEventId]
      ).catch(() => ({ rows: [] }));
      const sourceStartYmd = extractIsoDatePart(sourceEventRes.rows[0]?.start_datetime);
      const newStartYmd = extractIsoDatePart(normalizedStart);
      const sourceBaseDay = sourceStartYmd ? ymdToUtcDay(sourceStartYmd) : null;
      const sourceScheduleRes = await query(
        `SELECT title, item_date, item_time, location, note, added_by_name
         FROM event_schedule_items
         WHERE event_id = $1
         ORDER BY
           CASE WHEN COALESCE(TRIM(item_date), '') = '' THEN 1 ELSE 0 END ASC,
           item_date ASC,
           CASE WHEN COALESCE(TRIM(item_time), '') = '' THEN 1 ELSE 0 END ASC,
           item_time ASC,
           created_at ASC`,
        [duplicateFromEventId]
      ).catch(() => ({ rows: [] }));
      for (let i = 0; i < sourceScheduleRes.rows.length; i++) {
        const srcItem = sourceScheduleRes.rows[i];
        const newItemId = `sch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
        const srcItemYmd = extractIsoDatePart(srcItem.item_date);
        let targetItemDate = srcItemYmd;
        if (srcItemYmd && newStartYmd) {
          const itemDay = ymdToUtcDay(srcItemYmd);
          if (sourceBaseDay !== null && itemDay !== null) {
            targetItemDate = shiftYmdByDays(newStartYmd, itemDay - sourceBaseDay);
          } else {
            targetItemDate = newStartYmd;
          }
        } else if (!srcItemYmd && newStartYmd) {
          targetItemDate = "";
        }
        await query(
          `INSERT INTO event_schedule_items (
             id, event_id, group_id, title, item_date, item_time, location, note,
             added_by_id, added_by_name, created_at, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
          [
            newItemId,
            eventId,
            groupId,
            srcItem.title,
            targetItemDate,
            srcItem.item_time || "",
            srcItem.location || "",
            srcItem.note || "",
            organizerId,
            srcItem.added_by_name || ""
          ]
        );
        copiedScheduleItems.push({
          id: newItemId,
          eventId,
          groupId,
          title: srcItem.title,
          date: targetItemDate,
          time: srcItem.item_time || "",
          location: srcItem.location || "",
          note: srcItem.note || "",
          addedById: organizerId,
          addedByName: srcItem.added_by_name || "",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [organizerId]);
    const org = userRes.rows[0] || { name: "Organisateur", avatar: "" };
    const newEvent = {
      id: eventId,
      groupId,
      title,
      startDateTime: normalizedStart,
      endDateTime: normalizedEnd || void 0,
      location: location || "",
      gpsUrl: gpsUrl || void 0,
      description: description || "",
      bannerImage: bannerImage || void 0,
      organizerId,
      organizerName: org.name,
      organizerAvatar: org.avatar,
      reminder24h,
      publicRsvpToken,
      rsvp: initialRsvp,
      carpools: [],
      playlists: copiedPlaylists,
      scheduleItems: copiedScheduleItems,
      copiedTasks
    };
    realtimeBroadcaster.broadcast({
      type: "event:created",
      groupId,
      data: newEvent
    });
    res.json(newEvent);
  } catch (err) {
    console.error("Error in POST /events:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/events/:id", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id } = req.params;
    const {
      title,
      startDateTime,
      endDateTime,
      location,
      gpsUrl,
      description,
      bannerImage,
      reminder24h
    } = req.body;
    const rawStart = startDateTime || req.body.start_datetime || req.body.startDate || req.body.date;
    const rawEnd = endDateTime !== void 0 ? endDateTime : req.body.end_datetime ?? req.body.endDate;
    const normalizedStart = rawStart ? toIsoDateString(rawStart) : null;
    const normalizedEnd = rawEnd ? toIsoDateString(rawEnd) : null;
    const result = await query(
      `UPDATE events
       SET title = COALESCE($1, title),
           start_datetime = COALESCE($2, start_datetime),
           end_datetime = $3,
           location = COALESCE($4, location),
           gps_url = $5,
           description = COALESCE($6, description),
           banner_image = $7,
           reminder_24h = COALESCE($8, reminder_24h)
       WHERE id = $9
       RETURNING *`,
      [
        title,
        normalizedStart,
        normalizedEnd,
        location,
        gpsUrl || null,
        description,
        bannerImage || null,
        reminder24h,
        id
      ]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Event not found" });
    }
    const ev = result.rows[0];
    const [userRes, rsvpRes, carpoolsRes, playlistsRes, scheduleRes] = await Promise.all([
      query(`SELECT name, avatar FROM users WHERE id = $1`, [ev.organizer_id]),
      query(`SELECT user_id as "userId", status FROM event_rsvps WHERE event_id = $1`, [id]),
      query(
        `SELECT id, event_id as "eventId", group_id as "groupId", driver_id as "driverId",
                driver_name as "driverName", driver_avatar as "driverAvatar",
                car_label as "carLabel", departure_location as "departureLocation",
                seats_total as "seatsTotal", COALESCE(passengers, '[]'::jsonb) as passengers,
                notes, created_at as "createdAt"
         FROM event_carpools WHERE event_id = $1 ORDER BY created_at ASC`,
        [id]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT id, event_id as "eventId", group_id as "groupId", title, url, platform,
                added_by_id as "addedById", added_by_name as "addedByName", created_at as "createdAt"
         FROM event_playlists WHERE event_id = $1 ORDER BY created_at ASC`,
        [id]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT id, event_id as "eventId", group_id as "groupId", title,
                item_date as "date", item_time as "time", location, note,
                added_by_id as "addedById", added_by_name as "addedByName",
                created_at as "createdAt", updated_at as "updatedAt"
         FROM event_schedule_items
         WHERE event_id = $1
         ORDER BY
           CASE WHEN COALESCE(TRIM(item_date), '') = '' THEN 1 ELSE 0 END ASC,
           item_date ASC,
           CASE WHEN COALESCE(TRIM(item_time), '') = '' THEN 1 ELSE 0 END ASC,
           item_time ASC,
           created_at ASC`,
        [id]
      ).catch(() => ({ rows: [] }))
    ]);
    const org = userRes.rows[0] || { name: "Organisateur", avatar: "" };
    const rsvp = {};
    for (const r of rsvpRes.rows) {
      rsvp[r.userId] = r.status;
    }
    const updatedEvent = {
      id: ev.id,
      groupId: ev.group_id,
      title: ev.title,
      startDateTime: toIsoDateString(ev.start_datetime) || "",
      endDateTime: toIsoDateString(ev.end_datetime) || void 0,
      location: ev.location || "",
      gpsUrl: ev.gps_url || void 0,
      description: ev.description || "",
      bannerImage: ev.banner_image || void 0,
      organizerId: ev.organizer_id,
      organizerName: org.name,
      organizerAvatar: org.avatar,
      reminder24h: ev.reminder_24h,
      publicRsvpToken: ev.public_rsvp_token || void 0,
      rsvp,
      carpools: carpoolsRes.rows.map((c) => ({
        ...c,
        seatsTotal: Number(c.seatsTotal) || 1,
        passengers: Array.isArray(c.passengers) ? c.passengers : [],
        createdAt: toIsoDateString(c.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
      })),
      playlists: playlistsRes.rows.map((p) => ({
        ...p,
        createdAt: toIsoDateString(p.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
      })),
      scheduleItems: scheduleRes.rows.map((s) => ({
        ...s,
        date: s.date || "",
        time: s.time || "",
        location: s.location || "",
        note: s.note || "",
        createdAt: toIsoDateString(s.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: toIsoDateString(s.updatedAt) || void 0
      }))
    };
    realtimeBroadcaster.broadcast({
      type: "event:updated",
      groupId: ev.group_id,
      data: updatedEvent
    });
    res.json(updatedEvent);
  } catch (err) {
    console.error("Error in PUT /events/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [id]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM events WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "event:deleted",
      groupId,
      data: { eventId: id, groupId }
    });
    res.json({ success: true, eventId: id });
  } catch (err) {
    console.error("Error in DELETE /events/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/events/:id/rsvp", async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, status } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    await query(
      `INSERT INTO event_rsvps (event_id, user_id, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, user_id)
       DO UPDATE SET status = EXCLUDED.status`,
      [id, userId, status]
    );
    const evRes = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [id]);
    const groupId = evRes.rows[0]?.groupId;
    realtimeBroadcaster.broadcast({
      type: "event:rsvp",
      groupId,
      data: { eventId: id, userId, status }
    });
    res.json({ success: true, eventId: id, userId, status });
  } catch (err) {
    console.error("Error in PUT /events/:id/rsvp:", err);
    res.status(500).json({ error: err.message });
  }
});
var fetchEventCarpools = async (eventId) => {
  const res = await query(
    `SELECT id, event_id as "eventId", group_id as "groupId", driver_id as "driverId",
            driver_name as "driverName", driver_avatar as "driverAvatar",
            car_label as "carLabel", departure_location as "departureLocation",
            seats_total as "seatsTotal", COALESCE(passengers, '[]'::jsonb) as passengers,
            notes, created_at as "createdAt"
     FROM event_carpools
     WHERE event_id = $1
     ORDER BY created_at ASC`,
    [eventId]
  );
  return res.rows.map((c) => ({
    ...c,
    seatsTotal: Number(c.seatsTotal) || 1,
    passengers: Array.isArray(c.passengers) ? c.passengers : [],
    createdAt: toIsoDateString(c.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
  }));
};
var fetchEventPlaylists = async (eventId) => {
  const res = await query(
    `SELECT id, event_id as "eventId", group_id as "groupId", title, url, platform,
            added_by_id as "addedById", added_by_name as "addedByName", created_at as "createdAt"
     FROM event_playlists
     WHERE event_id = $1
     ORDER BY created_at ASC`,
    [eventId]
  );
  return res.rows.map((p) => ({
    ...p,
    createdAt: toIsoDateString(p.createdAt) || (/* @__PURE__ */ new Date()).toISOString()
  }));
};
apiRouter.post("/events/:id/carpools", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId } = req.params;
    const {
      driverId,
      driverName,
      driverAvatar,
      carLabel = "",
      departureLocation = "",
      seatsTotal = 3,
      notes = ""
    } = req.body;
    if (!driverId || driverId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const evRes = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [eventId]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable" });
    }
    const groupId = evRes.rows[0].groupId;
    const uRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [driverId]);
    const finalDriverName = (driverName || uRes.rows[0]?.name || "Conducteur").trim();
    const finalDriverAvatar = driverAvatar || uRes.rows[0]?.avatar || "";
    const clampedSeats = Math.max(1, Math.min(12, parseInt(String(seatsTotal), 10) || 3));
    const carpoolId = `car-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO event_carpools (id, event_id, group_id, driver_id, driver_name, driver_avatar, car_label, departure_location, seats_total, passengers, notes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, '[]'::jsonb, $10, NOW())`,
      [
        carpoolId,
        eventId,
        groupId,
        driverId,
        finalDriverName,
        finalDriverAvatar,
        String(carLabel || "").trim(),
        String(departureLocation || "").trim(),
        clampedSeats,
        String(notes || "").trim()
      ]
    );
    const carpools = await fetchEventCarpools(eventId);
    const carpool = carpools.find((c) => c.id === carpoolId);
    realtimeBroadcaster.broadcast({
      type: "event:carpools_updated",
      groupId,
      data: { eventId, groupId, carpools }
    });
    res.json({ carpool, carpools });
  } catch (err) {
    console.error("Error in POST /events/:id/carpools:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/events/:id/carpools/:carpoolId/toggle-seat", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId, carpoolId } = req.params;
    const { userId, userName, userAvatar } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const cRes = await query(
      `SELECT id, group_id as "groupId", driver_id as "driverId", seats_total as "seatsTotal", COALESCE(passengers, '[]'::jsonb) as passengers
       FROM event_carpools WHERE id = $1 AND event_id = $2`,
      [carpoolId, eventId]
    );
    if (cRes.rows.length === 0) {
      return res.status(404).json({ error: "Voiture introuvable" });
    }
    const row = cRes.rows[0];
    if (row.driverId === userId) {
      return res.status(400).json({ error: "Vous \xEAtes d\xE9j\xE0 le conducteur de cette voiture." });
    }
    let passengers = Array.isArray(row.passengers) ? row.passengers : [];
    const alreadyBooked = passengers.some((p) => p.userId === userId);
    if (alreadyBooked) {
      passengers = passengers.filter((p) => p.userId !== userId);
    } else {
      const totalSeats = Number(row.seatsTotal) || 1;
      if (passengers.length >= totalSeats) {
        return res.status(400).json({ error: "Toutes les places de cette voiture sont d\xE9j\xE0 r\xE9serv\xE9es." });
      }
      const uRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [userId]);
      passengers = [
        ...passengers,
        {
          userId,
          userName: (userName || uRes.rows[0]?.name || "Passager").trim(),
          userAvatar: userAvatar || uRes.rows[0]?.avatar || ""
        }
      ];
    }
    await query(`UPDATE event_carpools SET passengers = $1::jsonb WHERE id = $2`, [
      JSON.stringify(passengers),
      carpoolId
    ]);
    const carpools = await fetchEventCarpools(eventId);
    const carpool = carpools.find((c) => c.id === carpoolId);
    realtimeBroadcaster.broadcast({
      type: "event:carpools_updated",
      groupId: row.groupId,
      data: { eventId, groupId: row.groupId, carpools }
    });
    res.json({ carpool, carpools });
  } catch (err) {
    console.error("Error in PUT /events/:id/carpools/:carpoolId/toggle-seat:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/events/:id/carpools/:carpoolId", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId, carpoolId } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM event_carpools WHERE id = $1`, [carpoolId]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM event_carpools WHERE id = $1 AND event_id = $2`, [carpoolId, eventId]);
    const carpools = await fetchEventCarpools(eventId);
    if (groupId) {
      realtimeBroadcaster.broadcast({
        type: "event:carpools_updated",
        groupId,
        data: { eventId, groupId, carpools }
      });
    }
    res.json({ success: true, carpools });
  } catch (err) {
    console.error("Error in DELETE /events/:id/carpools/:carpoolId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/events/:id/playlists", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId } = req.params;
    const { title, url, addedById, addedByName } = req.body;
    const cleanTitle = String(title || "").trim();
    let cleanUrl = String(url || "").trim();
    if (!cleanTitle || !cleanUrl) {
      return res.status(400).json({ error: "Le titre et le lien de la playlist sont requis." });
    }
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const evRes = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [eventId]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable" });
    }
    const groupId = evRes.rows[0].groupId;
    let finalAddedByName = String(addedByName || "").trim();
    if (!finalAddedByName && addedById) {
      const uRes = await query(`SELECT name FROM users WHERE id = $1`, [addedById]);
      finalAddedByName = uRes.rows[0]?.name || "Membre";
    }
    const platform = detectMusicPlatform(cleanUrl);
    const playlistId = `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO event_playlists (id, event_id, group_id, title, url, platform, added_by_id, added_by_name, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
      [playlistId, eventId, groupId, cleanTitle, cleanUrl, platform, addedById || null, finalAddedByName]
    );
    const playlists = await fetchEventPlaylists(eventId);
    const playlist = playlists.find((p) => p.id === playlistId);
    realtimeBroadcaster.broadcast({
      type: "event:playlists_updated",
      groupId,
      data: { eventId, groupId, playlists }
    });
    res.json({ playlist, playlists });
  } catch (err) {
    console.error("Error in POST /events/:id/playlists:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/events/:id/playlists/:playlistId", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId, playlistId } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM event_playlists WHERE id = $1`, [playlistId]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM event_playlists WHERE id = $1 AND event_id = $2`, [playlistId, eventId]);
    const playlists = await fetchEventPlaylists(eventId);
    if (groupId) {
      realtimeBroadcaster.broadcast({
        type: "event:playlists_updated",
        groupId,
        data: { eventId, groupId, playlists }
      });
    }
    res.json({ success: true, playlists });
  } catch (err) {
    console.error("Error in DELETE /events/:id/playlists/:playlistId:", err);
    res.status(500).json({ error: err.message });
  }
});
var fetchEventScheduleItems = async (eventId) => {
  const res = await query(
    `SELECT id, event_id as "eventId", group_id as "groupId", title,
            item_date as "date", item_time as "time", location, note,
            added_by_id as "addedById", added_by_name as "addedByName",
            created_at as "createdAt", updated_at as "updatedAt"
     FROM event_schedule_items
     WHERE event_id = $1
     ORDER BY
       CASE WHEN COALESCE(TRIM(item_date), '') = '' THEN 1 ELSE 0 END ASC,
       item_date ASC,
       CASE WHEN COALESCE(TRIM(item_time), '') = '' THEN 1 ELSE 0 END ASC,
       item_time ASC,
       created_at ASC`,
    [eventId]
  );
  return res.rows.map((s) => ({
    ...s,
    date: s.date || "",
    time: s.time || "",
    location: s.location || "",
    note: s.note || "",
    createdAt: toIsoDateString(s.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: toIsoDateString(s.updatedAt) || void 0
  }));
};
var normalizeScheduleDate = (raw) => {
  const str = String(raw || "").trim();
  if (!str) return "";
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : "";
};
var normalizeScheduleTime = (raw) => {
  const str = String(raw || "").trim();
  if (!str) return "";
  const m = str.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return "";
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};
apiRouter.post("/events/:id/schedule", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId } = req.params;
    const { title, date = "", time = "", location = "", note = "", addedById, addedByName } = req.body;
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      return res.status(400).json({ error: "Le titre de l'\xE9tape est requis." });
    }
    const cleanDate = normalizeScheduleDate(date);
    const cleanTime = normalizeScheduleTime(time);
    const cleanLocation = String(location || "").trim().slice(0, 255);
    const cleanNote = String(note || "").trim().slice(0, 1e3);
    const evRes = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [eventId]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable" });
    }
    const groupId = evRes.rows[0].groupId;
    let finalAddedByName = String(addedByName || "").trim();
    if (!finalAddedByName && addedById) {
      const uRes = await query(`SELECT name FROM users WHERE id = $1`, [addedById]);
      finalAddedByName = uRes.rows[0]?.name || "Membre";
    }
    const itemId = `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO event_schedule_items (
         id, event_id, group_id, title, item_date, item_time, location, note,
         added_by_id, added_by_name, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())`,
      [itemId, eventId, groupId, cleanTitle, cleanDate, cleanTime, cleanLocation, cleanNote, addedById || null, finalAddedByName]
    );
    const scheduleItems = await fetchEventScheduleItems(eventId);
    const item = scheduleItems.find((s) => s.id === itemId);
    realtimeBroadcaster.broadcast({
      type: "event:schedule_updated",
      groupId,
      data: { eventId, groupId, scheduleItems }
    });
    res.json({ item, scheduleItems });
  } catch (err) {
    console.error("Error in POST /events/:id/schedule:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/events/:id/schedule/:itemId", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId, itemId } = req.params;
    const { title, date = "", time = "", location = "", note = "" } = req.body;
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      return res.status(400).json({ error: "Le titre de l'\xE9tape est requis." });
    }
    const cleanDate = normalizeScheduleDate(date);
    const cleanTime = normalizeScheduleTime(time);
    const cleanLocation = String(location || "").trim().slice(0, 255);
    const cleanNote = String(note || "").trim().slice(0, 1e3);
    const existing = await query(
      `SELECT group_id as "groupId" FROM event_schedule_items WHERE id = $1 AND event_id = $2`,
      [itemId, eventId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "\xC9tape introuvable" });
    }
    const groupId = existing.rows[0].groupId;
    await query(
      `UPDATE event_schedule_items
       SET title = $1, item_date = $2, item_time = $3, location = $4, note = $5, updated_at = NOW()
       WHERE id = $6 AND event_id = $7`,
      [cleanTitle, cleanDate, cleanTime, cleanLocation, cleanNote, itemId, eventId]
    );
    const scheduleItems = await fetchEventScheduleItems(eventId);
    const item = scheduleItems.find((s) => s.id === itemId);
    if (groupId) {
      realtimeBroadcaster.broadcast({
        type: "event:schedule_updated",
        groupId,
        data: { eventId, groupId, scheduleItems }
      });
    }
    res.json({ item, scheduleItems });
  } catch (err) {
    console.error("Error in PUT /events/:id/schedule/:itemId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/events/:id/schedule/:itemId", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId, itemId } = req.params;
    const existing = await query(
      `SELECT group_id as "groupId" FROM event_schedule_items WHERE id = $1 AND event_id = $2`,
      [itemId, eventId]
    );
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM event_schedule_items WHERE id = $1 AND event_id = $2`, [itemId, eventId]);
    const scheduleItems = await fetchEventScheduleItems(eventId);
    if (groupId) {
      realtimeBroadcaster.broadcast({
        type: "event:schedule_updated",
        groupId,
        data: { eventId, groupId, scheduleItems }
      });
    }
    res.json({ success: true, scheduleItems });
  } catch (err) {
    console.error("Error in DELETE /events/:id/schedule/:itemId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/events/:id/guests", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId } = req.params;
    const { name, firstName, status = "going", avatar = "/Avatar_Lapin.jpg", shares = 1 } = req.body;
    const trimmedName = String(name || firstName || "").trim();
    if (!trimmedName) {
      return res.status(400).json({ error: "Le pr\xE9nom ou nom de l'invit\xE9 est requis." });
    }
    const validStatus = ["going", "maybe", "declined"].includes(status) ? status : "going";
    const evRes = await query(`SELECT group_id as "groupId" FROM events WHERE id = $1`, [eventId]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable" });
    }
    const groupId = evRes.rows[0].groupId;
    const virtualUserId = `user-virt-${crypto2.randomUUID()}`;
    const cleanPrefix = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, "") || "invite";
    const randomHandle = `@${cleanPrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const dummyEmail = `${virtualUserId}@outlys.local`;
    await query(
      `INSERT INTO users (id, name, email, handle, avatar, shares, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [virtualUserId, trimmedName, dummyEmail, randomHandle, avatar, shares || 1]
    );
    await query(
      `INSERT INTO group_members (group_id, user_id, role, joined_at)
       VALUES ($1, $2, 'member', NOW())`,
      [groupId, virtualUserId]
    );
    await query(
      `INSERT INTO event_rsvps (event_id, user_id, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, user_id) DO UPDATE SET status = EXCLUDED.status`,
      [eventId, virtualUserId, validStatus]
    );
    const memberData = {
      id: virtualUserId,
      userId: virtualUserId,
      firstName: trimmedName,
      lastName: "",
      name: trimmedName,
      handle: randomHandle,
      avatar,
      shares: shares || 1,
      role: "member",
      isVirtual: true
    };
    realtimeBroadcaster.broadcast({
      type: "group:member_added",
      groupId,
      data: { groupId, member: memberData }
    });
    realtimeBroadcaster.broadcast({
      type: "event:rsvp",
      groupId,
      data: { eventId, userId: virtualUserId, status: validStatus }
    });
    res.json({
      success: true,
      eventId,
      groupId,
      member: memberData,
      rsvpStatus: validStatus
    });
  } catch (err) {
    console.error("Error in POST /events/:id/guests:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/events/:id/rsvp-link", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { id: eventId } = req.params;
    const evRes = await query(`SELECT id, public_rsvp_token as "token" FROM events WHERE id = $1`, [eventId]);
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable" });
    }
    let token = evRes.rows[0].token;
    if (!token) {
      token = `rsvp-${crypto2.randomBytes(6).toString("hex")}`;
      await query(`UPDATE events SET public_rsvp_token = $1 WHERE id = $2`, [token, eventId]);
    }
    const baseUrl = getRequestAppUrl(req);
    res.json({
      token,
      url: `${baseUrl}/rsvp/${token}`
    });
  } catch (err) {
    console.error("Error in POST /events/:id/rsvp-link:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/public/events/:token", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { token } = req.params;
    const evRes = await query(
      `SELECT e.id, e.group_id as "groupId", e.title,
              e.start_datetime as "startDateTime", e.end_datetime as "endDateTime",
              e.location, e.gps_url as "gpsUrl", e.description, e.banner_image as "bannerImage",
              e.public_rsvp_token as "token",
              COALESCE(g.name, 'Groupe Outlys') as "groupName",
              COALESCE(u.name, 'Organisateur') as "organizerName"
       FROM events e
       LEFT JOIN groups g ON e.group_id = g.id
       LEFT JOIN users u ON e.organizer_id = u.id
       WHERE e.public_rsvp_token = $1
       LIMIT 1`,
      [token]
    );
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "Lien d'invitation introuvable ou expir\xE9." });
    }
    const ev = evRes.rows[0];
    const countsRes = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'going')::int as "confirmedCount",
         COUNT(*) FILTER (WHERE status = 'maybe')::int as "maybeCount"
       FROM event_rsvps
       WHERE event_id = $1`,
      [ev.id]
    );
    res.json({
      id: ev.id,
      title: ev.title,
      startDateTime: toIsoDateString(ev.startDateTime) || "",
      endDateTime: toIsoDateString(ev.endDateTime) || void 0,
      location: ev.location || "",
      gpsUrl: ev.gpsUrl || void 0,
      description: ev.description || "",
      bannerImage: ev.bannerImage || void 0,
      groupName: ev.groupName,
      organizerName: ev.organizerName,
      confirmedCount: countsRes.rows[0]?.confirmedCount || 0,
      maybeCount: countsRes.rows[0]?.maybeCount || 0,
      token: ev.token
    });
  } catch (err) {
    console.error("Error in GET /public/events/:token:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/public/events/:token/rsvp", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const { token } = req.params;
    const { guestName, status, guestId } = req.body;
    const trimmedName = String(guestName || "").trim();
    if (!trimmedName) {
      return res.status(400).json({ error: "Merci d'indiquer votre pr\xE9nom." });
    }
    const validStatus = ["going", "maybe", "declined"].includes(status) ? status : "going";
    const evRes = await query(
      `SELECT id, group_id as "groupId", title FROM events WHERE public_rsvp_token = $1 LIMIT 1`,
      [token]
    );
    if (evRes.rows.length === 0) {
      return res.status(404).json({ error: "\xC9v\xE9nement introuvable ou lien expir\xE9." });
    }
    const ev = evRes.rows[0];
    const groupId = ev.groupId;
    let finalGuestId = null;
    let isNewMember = false;
    const avatar = "/Avatar_Lapin.jpg";
    if (guestId && typeof guestId === "string" && guestId.startsWith("user-virt-")) {
      const existingRes = await query(
        `SELECT u.id FROM users u
         JOIN group_members gm ON gm.user_id = u.id
         WHERE u.id = $1 AND gm.group_id = $2`,
        [guestId, groupId]
      );
      if (existingRes.rows.length > 0) {
        finalGuestId = existingRes.rows[0].id;
        await query(`UPDATE users SET name = $1 WHERE id = $2`, [trimmedName, finalGuestId]);
      }
    }
    if (!finalGuestId) {
      const sameNameRes = await query(
        `SELECT u.id FROM users u
         JOIN group_members gm ON gm.user_id = u.id
         WHERE gm.group_id = $1 AND u.id LIKE 'user-virt-%' AND LOWER(TRIM(u.name)) = LOWER($2)
         LIMIT 1`,
        [groupId, trimmedName]
      );
      if (sameNameRes.rows.length > 0) {
        finalGuestId = sameNameRes.rows[0].id;
      }
    }
    let memberData = null;
    if (!finalGuestId) {
      finalGuestId = `user-virt-${crypto2.randomUUID()}`;
      const cleanPrefix = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, "") || "invite";
      const randomHandle = `@${cleanPrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const dummyEmail = `${finalGuestId}@outlys.local`;
      await query(
        `INSERT INTO users (id, name, email, handle, avatar, shares, created_at)
         VALUES ($1, $2, $3, $4, $5, 1, NOW())`,
        [finalGuestId, trimmedName, dummyEmail, randomHandle, avatar]
      );
      await query(
        `INSERT INTO group_members (group_id, user_id, role, joined_at)
         VALUES ($1, $2, 'member', NOW())`,
        [groupId, finalGuestId]
      );
      isNewMember = true;
      memberData = {
        id: finalGuestId,
        userId: finalGuestId,
        firstName: trimmedName,
        lastName: "",
        name: trimmedName,
        handle: randomHandle,
        avatar,
        shares: 1,
        role: "member",
        isVirtual: true
      };
    }
    await query(
      `INSERT INTO event_rsvps (event_id, user_id, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, user_id) DO UPDATE SET status = EXCLUDED.status`,
      [ev.id, finalGuestId, validStatus]
    );
    if (isNewMember && memberData) {
      realtimeBroadcaster.broadcast({
        type: "group:member_added",
        groupId,
        data: { groupId, member: memberData }
      });
    }
    realtimeBroadcaster.broadcast({
      type: "event:rsvp",
      groupId,
      data: { eventId: ev.id, userId: finalGuestId, status: validStatus }
    });
    const countsRes = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'going')::int as "confirmedCount",
         COUNT(*) FILTER (WHERE status = 'maybe')::int as "maybeCount"
       FROM event_rsvps
       WHERE event_id = $1`,
      [ev.id]
    );
    res.json({
      success: true,
      guestId: finalGuestId,
      guestName: trimmedName,
      status: validStatus,
      confirmedCount: countsRes.rows[0]?.confirmedCount || 0,
      maybeCount: countsRes.rows[0]?.maybeCount || 0
    });
  } catch (err) {
    console.error("Error in POST /public/events/:token/rsvp:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/availability", async (req, res) => {
  try {
    const { groupId, date } = req.query;
    if (!groupId) {
      return res.status(400).json({ error: "groupId is required" });
    }
    const targetDateStr = date || (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    const tzOffsetMinutes = req.query.tz ? Number(req.query.tz) : 0;
    const membersRes = await query(
      `SELECT u.id, u.name, u.name as "firstName", '' as "lastName", u.avatar
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       WHERE gm.group_id = $1
       ORDER BY u.name ASC`,
      [groupId]
    );
    const eventsRes = await query(
      `SELECT e.id, e.start_datetime as "startDateTime", e.end_datetime as "endDateTime", r.user_id as "userId"
       FROM event_rsvps r
       JOIN events e ON r.event_id = e.id
       WHERE r.status = 'going'
         AND (e.start_datetime::date = $1::date OR (e.end_datetime IS NOT NULL AND e.end_datetime::date >= $1::date AND e.start_datetime::date <= $1::date))`,
      [targetDateStr]
    );
    const timeSlots = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`);
    const [selYear, selMonth, selDay] = targetDateStr.split("-").map(Number);
    const availability = membersRes.rows.map((member) => {
      const memberEvents = eventsRes.rows.filter((ev) => ev.userId === member.id);
      const slots = timeSlots.map((slot) => {
        const [hour] = slot.split(":").map(Number);
        const slotStartMs = Date.UTC(selYear, selMonth - 1, selDay, hour, 0, 0) + tzOffsetMinutes * 60 * 1e3;
        const slotEndMs = slotStartMs + 36e5;
        const isBusy = memberEvents.some((ev) => {
          const start = new Date(ev.startDateTime).getTime();
          const end = ev.endDateTime ? new Date(ev.endDateTime).getTime() : start + 36e5;
          return start < slotEndMs && end > slotStartMs;
        });
        return {
          time: slot,
          status: isBusy ? "busy" : "free",
          label: isBusy ? "Occup\xE9(e)" : "Libre"
        };
      });
      return {
        memberId: member.id,
        memberName: member.name || member.firstName || "Membre",
        memberAvatar: member.avatar,
        slots
      };
    });
    res.json({
      date: targetDateStr,
      timeSlots,
      members: availability
    });
  } catch (err) {
    console.error("Error in GET /availability:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/messages", async (req, res) => {
  try {
    const groupId = req.query.groupId;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : void 0;
    const before = req.query.before;
    let baseSql = `
      SELECT m.id, m.group_id as "groupId", m.sender_id as "senderId",
             CASE
               WHEN m.is_system THEN 'Outlys Bot'
               ELSE COALESCE(u.name, 'Membre')
             END as "senderName",
             COALESCE(u.avatar, '') as "senderAvatar",
             m.timestamp, m.text, m.image_url as "imageUrl",
             m.is_system as "isSystem", m.system_type as "systemType",
             COALESCE(m.read_by, '[]'::jsonb) as "readBy",
             COALESCE(m.reactions, '[]'::jsonb) as reactions
      FROM chat_messages m
      LEFT JOIN users u ON m.sender_id = u.id
    `;
    const conditions = [];
    const params = [];
    if (groupId) {
      params.push(groupId);
      conditions.push(`m.group_id = $${params.length}`);
    }
    if (before) {
      params.push(before);
      conditions.push(`m.timestamp < $${params.length}`);
    }
    if (conditions.length > 0) {
      baseSql += ` WHERE ` + conditions.join(" AND ");
    }
    const processRows = (rows) => {
      return rows.map((row) => {
        let imageUrls = void 0;
        let primaryImageUrl = row.imageUrl;
        if (row.imageUrl && typeof row.imageUrl === "string" && row.imageUrl.startsWith("[") && row.imageUrl.endsWith("]")) {
          try {
            const parsed = JSON.parse(row.imageUrl);
            if (Array.isArray(parsed) && parsed.length > 0) {
              imageUrls = parsed;
              primaryImageUrl = parsed[0];
            }
          } catch (_) {
          }
        }
        return {
          ...row,
          imageUrl: primaryImageUrl,
          imageUrls: imageUrls || (row.imageUrl ? [row.imageUrl] : void 0)
        };
      });
    };
    const effectiveLimit = limit && limit > 0 ? limit : 60;
    params.push(effectiveLimit);
    const sql = `
      SELECT * FROM (
        ${baseSql}
        ORDER BY m.timestamp DESC
        LIMIT $${params.length}
      ) sub
      ORDER BY sub.timestamp ASC
    `;
    const result = await query(sql, params);
    return res.json(processRows(result.rows));
  } catch (err) {
    console.error("Error in GET /messages:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/messages", async (req, res) => {
  try {
    const {
      id = `msg-${Date.now()}`,
      groupId,
      senderId,
      text = "",
      imageUrl = null,
      imageUrls = null,
      isSystem = false,
      systemType = null,
      readBy = [],
      reactions = [],
      timestamp = (/* @__PURE__ */ new Date()).toISOString()
    } = req.body;
    if (!senderId || senderId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const effectiveReadBy = Array.isArray(readBy) && readBy.length > 0 ? readBy : [senderId];
    const allImages = Array.isArray(imageUrls) && imageUrls.length > 0 ? imageUrls : imageUrl ? [imageUrl] : [];
    const storedImageUrl = allImages.length > 1 ? JSON.stringify(allImages) : allImages.length === 1 ? allImages[0] : null;
    await query(
      `INSERT INTO chat_messages (id, group_id, sender_id, timestamp, text, image_url, is_system, system_type, read_by, reactions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        groupId,
        senderId,
        timestamp,
        text,
        storedImageUrl,
        isSystem,
        systemType,
        JSON.stringify(readBy),
        JSON.stringify(reactions)
      ]
    );
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [senderId]);
    const user = userRes.rows[0];
    const senderName = isSystem ? "Outlys Bot" : user?.name || "Membre";
    const senderAvatar = isSystem ? "" : user?.avatar || "";
    for (const img of allImages) {
      const existingGal = await query(
        `SELECT id FROM gallery_items WHERE group_id = $1 AND image_url = $2`,
        [groupId, img]
      );
      if (existingGal.rows.length === 0) {
        const galId = `gal-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await query(
          `INSERT INTO gallery_items (id, group_id, image_url, uploader_id, caption, timestamp)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT DO NOTHING`,
          [galId, groupId, img, senderId, text || "Photo partag\xE9e dans le fil", timestamp]
        );
        realtimeBroadcaster.broadcast({
          type: "gallery:uploaded",
          groupId,
          userId: senderId,
          data: {
            id: galId,
            groupId,
            imageUrl: img,
            uploaderId: senderId,
            uploaderName: senderName,
            uploaderAvatar: senderAvatar,
            caption: text || "Photo partag\xE9e dans le fil",
            timestamp
          }
        });
      }
    }
    const newMsg = {
      id,
      groupId,
      senderId,
      senderName,
      senderAvatar,
      timestamp,
      text,
      imageUrl: allImages.length > 0 ? allImages[0] : null,
      imageUrls: allImages.length > 0 ? allImages : void 0,
      isSystem,
      systemType,
      readBy,
      reactions
    };
    realtimeBroadcaster.broadcast({
      type: "message:created",
      groupId,
      data: newMsg
    });
    res.json(newMsg);
  } catch (err) {
    console.error("Error in POST /messages:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/messages/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Le contenu du message est requis" });
    }
    const updatedRes = await query(
      `UPDATE chat_messages
       SET text = $1
       WHERE id = $2
       RETURNING id, group_id as "groupId", sender_id as "senderId", timestamp, text, image_url as "imageUrl", is_system as "isSystem", system_type as "systemType", read_by as "readBy", reactions`,
      [text.trim(), id]
    );
    if (updatedRes.rows.length === 0) {
      return res.status(404).json({ error: "Message introuvable" });
    }
    const msg = updatedRes.rows[0];
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [msg.senderId]);
    const user = userRes.rows[0];
    const senderName = msg.isSystem ? "Outlys Bot" : user?.name || "Membre";
    const senderAvatar = msg.isSystem ? "" : user?.avatar || "";
    const fullMessage = {
      ...msg,
      senderName,
      senderAvatar
    };
    realtimeBroadcaster.broadcast({
      type: "message:updated",
      groupId: msg.groupId,
      data: fullMessage
    });
    res.json(fullMessage);
  } catch (err) {
    console.error("Error in PUT /messages/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/messages/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT id, group_id as "groupId" FROM chat_messages WHERE id = $1`, [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: "Message introuvable" });
    }
    const groupId = existing.rows[0].groupId;
    await query(`DELETE FROM chat_messages WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "message:deleted",
      groupId,
      data: { id, groupId }
    });
    res.json({ success: true, id, groupId });
  } catch (err) {
    console.error("Error in DELETE /messages/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/messages/:id/react", async (req, res) => {
  try {
    const { id } = req.params;
    const { emoji, userId } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    if (!emoji) {
      return res.status(400).json({ error: "Emoji is required" });
    }
    const msgRes = await query(`SELECT group_id as "groupId", reactions FROM chat_messages WHERE id = $1`, [id]);
    if (msgRes.rows.length === 0) {
      return res.status(404).json({ error: "Message not found" });
    }
    const groupId = msgRes.rows[0].groupId;
    let reactions = msgRes.rows[0].reactions || [];
    const existingEmojiGroup = reactions.find((r) => r.emoji === emoji);
    if (existingEmojiGroup) {
      if (existingEmojiGroup.users.includes(userId)) {
        existingEmojiGroup.users = existingEmojiGroup.users.filter((u) => u !== userId);
      } else {
        existingEmojiGroup.users.push(userId);
      }
    } else {
      reactions.push({
        emoji,
        users: [userId]
      });
    }
    reactions = reactions.filter((r) => r.users.length > 0);
    await query(
      `UPDATE chat_messages SET reactions = $1 WHERE id = $2`,
      [JSON.stringify(reactions), id]
    );
    realtimeBroadcaster.broadcast({
      type: "message:reaction",
      groupId,
      data: { messageId: id, groupId, reactions }
    });
    res.json({ success: true, messageId: id, reactions });
  } catch (err) {
    console.error("Error in POST /messages/:id/react:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/groups/:groupId/messages/read", async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.body;
    if (!groupId || !userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e ou identifiants manquants" });
    }
    await query(
      `UPDATE chat_messages
       SET read_by = CASE
         WHEN read_by IS NULL OR jsonb_typeof(read_by) != 'array' THEN jsonb_build_array($1::text)
         WHEN NOT (read_by ? $1) THEN read_by || jsonb_build_array($1::text)
         ELSE read_by
       END
       WHERE group_id = $2 AND (read_by IS NULL OR NOT (read_by ? $1))`,
      [userId, groupId]
    );
    realtimeBroadcaster.broadcast({
      type: "message:read",
      groupId,
      data: { groupId, userId }
    });
    res.json({ success: true, groupId, userId });
  } catch (err) {
    console.error("Error in POST /groups/:groupId/messages/read:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/polls", async (req, res) => {
  try {
    const groupId = req.query.groupId;
    let sql = `
      SELECT p.id, p.group_id as "groupId", p.title, p.type, p.description,
             p.created_by as "createdBy",
             COALESCE(u.name, 'Membre') as "creatorName",
             COALESCE(u.avatar, '') as "creatorAvatar",
             p.created_at as "createdAt"
      FROM polls p
      LEFT JOIN users u ON p.created_by = u.id
    `;
    const params = [];
    if (groupId) {
      sql += ` WHERE p.group_id = $1`;
      params.push(groupId);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const pollsRes = await query(sql, params);
    let optionsRes = { rows: [] };
    if (pollsRes.rows.length > 0) {
      const pollIds = pollsRes.rows.map((p) => p.id);
      optionsRes = await query(
        `SELECT id, poll_id as "pollId", text, date_value as "dateValue", end_date_value as "endDateValue", COALESCE(votes, '[]'::jsonb) as votes
         FROM poll_options
         WHERE poll_id = ANY($1)
         ORDER BY id ASC`,
        [pollIds]
      );
    }
    const optionsByPoll = {};
    for (const opt of optionsRes.rows) {
      if (!optionsByPoll[opt.pollId]) {
        optionsByPoll[opt.pollId] = [];
      }
      optionsByPoll[opt.pollId].push({
        id: opt.id,
        text: opt.text,
        dateValue: opt.dateValue,
        endDateValue: opt.endDateValue,
        startDate: opt.dateValue,
        endDate: opt.endDateValue,
        votes: opt.votes
      });
    }
    const fullPolls = pollsRes.rows.map((p) => ({
      ...p,
      options: optionsByPoll[p.id] || []
    }));
    res.json(fullPolls);
  } catch (err) {
    console.error("Error in GET /polls:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/polls", async (req, res) => {
  try {
    const { groupId, title, type, description, createdBy, options = [] } = req.body;
    if (!createdBy || createdBy === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const pollId = `poll-${Date.now()}`;
    await query(
      `INSERT INTO polls (id, group_id, title, type, description, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [pollId, groupId, title, type, description || null, createdBy]
    );
    const createdOptions = [];
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const optId = `opt-${Date.now()}-${i}`;
      const startDateVal = opt.startDate || opt.dateValue || null;
      const endDateVal = opt.endDate || opt.endDateValue || null;
      await query(
        `INSERT INTO poll_options (id, poll_id, text, date_value, end_date_value, votes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [optId, pollId, opt.text, startDateVal, endDateVal, JSON.stringify(opt.votes || [])]
      );
      createdOptions.push({
        id: optId,
        text: opt.text,
        dateValue: startDateVal,
        endDateValue: endDateVal,
        startDate: startDateVal,
        endDate: endDateVal,
        votes: opt.votes || []
      });
    }
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [createdBy]);
    const user = userRes.rows[0];
    const createdPoll = {
      id: pollId,
      groupId,
      title,
      type,
      description,
      createdBy,
      creatorName: user?.name || "Membre",
      creatorAvatar: user?.avatar || "",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      options: createdOptions
    };
    realtimeBroadcaster.broadcast({
      type: "poll:created",
      groupId,
      data: createdPoll
    });
    res.json(createdPoll);
  } catch (err) {
    console.error("Error in POST /polls:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/polls/:pollId/vote", async (req, res) => {
  try {
    const { pollId } = req.params;
    const { optionId, userId, status = "available" } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [userId]);
    const user = userRes.rows[0] || { name: "Utilisateur", avatar: "" };
    const optRes = await query(`SELECT id, votes FROM poll_options WHERE id = $1 AND poll_id = $2`, [optionId, pollId]);
    if (optRes.rows.length === 0) {
      return res.status(404).json({ error: "Option not found" });
    }
    const currentVotes = optRes.rows[0].votes || [];
    const otherVotes = currentVotes.filter((v) => v.userId !== userId);
    const updatedVotes = [
      ...otherVotes,
      {
        userId,
        userName: user.name,
        userAvatar: user.avatar,
        status
      }
    ];
    await query(`UPDATE poll_options SET votes = $1 WHERE id = $2`, [JSON.stringify(updatedVotes), optionId]);
    const pRes = await query(`SELECT group_id as "groupId" FROM polls WHERE id = $1`, [pollId]);
    const groupId = pRes.rows[0]?.groupId;
    realtimeBroadcaster.broadcast({
      type: "poll:voted",
      groupId,
      data: { pollId, optionId, votes: updatedVotes }
    });
    res.json({ success: true, pollId, optionId, votes: updatedVotes });
  } catch (err) {
    console.error("Error in POST /polls/:pollId/vote:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/polls/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, type, description, options = [] } = req.body;
    const pollRes = await query(
      `UPDATE polls
       SET title = COALESCE($1, title),
           type = COALESCE($2, type),
           description = COALESCE($3, description)
       WHERE id = $4
       RETURNING *`,
      [title, type, description, id]
    );
    if (pollRes.rows.length === 0) {
      return res.status(404).json({ error: "Sondage introuvable" });
    }
    const poll = pollRes.rows[0];
    if (options && options.length > 0) {
      const existingOptsRes = await query(`SELECT id, votes FROM poll_options WHERE poll_id = $1`, [id]);
      const existingVotesMap = /* @__PURE__ */ new Map();
      for (const row of existingOptsRes.rows) {
        existingVotesMap.set(row.id, row.votes || []);
      }
      await query(`DELETE FROM poll_options WHERE poll_id = $1`, [id]);
      for (let i = 0; i < options.length; i++) {
        const opt = options[i];
        const optId = opt.id && !opt.id.startsWith("temp-") ? opt.id : `opt-${Date.now()}-${i}`;
        const startDateVal = opt.startDate || opt.dateValue || null;
        const endDateVal = opt.endDate || opt.endDateValue || null;
        const votes = opt.votes || existingVotesMap.get(opt.id) || [];
        await query(
          `INSERT INTO poll_options (id, poll_id, text, date_value, end_date_value, votes)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [optId, id, opt.text, startDateVal, endDateVal, JSON.stringify(votes)]
        );
      }
    }
    const updatedOptionsRes = await query(
      `SELECT id, text, date_value as "dateValue", end_date_value as "endDateValue", votes
       FROM poll_options
       WHERE poll_id = $1
       ORDER BY id ASC`,
      [id]
    );
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [poll.created_by]);
    const user = userRes.rows[0];
    const updatedPoll = {
      id: poll.id,
      groupId: poll.group_id,
      title: poll.title,
      type: poll.type,
      description: poll.description,
      createdBy: poll.created_by,
      creatorName: user?.name || "Membre",
      creatorAvatar: user?.avatar || "",
      createdAt: poll.created_at,
      options: updatedOptionsRes.rows.map((opt) => ({
        id: opt.id,
        text: opt.text,
        dateValue: opt.dateValue,
        endDateValue: opt.endDateValue,
        startDate: opt.dateValue,
        endDate: opt.endDateValue,
        votes: opt.votes || []
      }))
    };
    realtimeBroadcaster.broadcast({
      type: "poll:updated",
      groupId: poll.group_id,
      data: updatedPoll
    });
    res.json(updatedPoll);
  } catch (err) {
    console.error("Error in PUT /polls/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/polls/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM polls WHERE id = $1`, [id]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM poll_options WHERE poll_id = $1`, [id]);
    await query(`DELETE FROM polls WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "poll:deleted",
      groupId,
      data: { pollId: id, groupId }
    });
    res.json({ success: true, pollId: id });
  } catch (err) {
    console.error("Error in DELETE /polls/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/gallery", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const groupId = req.query.groupId;
    const eventId = req.query.eventId;
    let sql = `
      SELECT g.id, g.group_id as "groupId", g.event_id as "eventId", g.image_url as "imageUrl",
             g.uploader_id as "uploaderId",
             COALESCE(u.name, 'Membre') as "uploaderName",
             COALESCE(u.avatar, '') as "uploaderAvatar",
             g.caption, g.timestamp
      FROM gallery_items g
      LEFT JOIN users u ON g.uploader_id = u.id
    `;
    const params = [];
    if (groupId && eventId) {
      sql += ` WHERE g.group_id = $1 AND g.event_id = $2`;
      params.push(groupId, eventId);
    } else if (groupId) {
      sql += ` WHERE g.group_id = $1`;
      params.push(groupId);
    } else if (eventId) {
      sql += ` WHERE g.event_id = $1`;
      params.push(eventId);
    }
    sql += ` ORDER BY g.timestamp DESC`;
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /gallery:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/gallery", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const {
      groupId,
      eventId = null,
      imageUrl,
      uploaderId,
      caption = "",
      timestamp = (/* @__PURE__ */ new Date()).toISOString()
    } = req.body;
    if (!uploaderId || uploaderId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const id = `gal-${Date.now()}`;
    await query(
      `INSERT INTO gallery_items (id, group_id, event_id, image_url, uploader_id, caption, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, groupId, eventId || null, imageUrl, uploaderId, caption, timestamp]
    );
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [uploaderId]);
    const user = userRes.rows[0];
    const newItem = {
      id,
      groupId,
      eventId: eventId || null,
      imageUrl,
      uploaderId,
      uploaderName: user?.name || "Membre",
      uploaderAvatar: user?.avatar || "",
      caption,
      timestamp
    };
    realtimeBroadcaster.broadcast({
      type: "gallery:uploaded",
      groupId,
      userId: uploaderId,
      data: newItem
    });
    res.json(newItem);
  } catch (err) {
    console.error("Error in POST /gallery:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/gallery/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM gallery_items WHERE id = $1`, [id]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM gallery_items WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "gallery:deleted",
      groupId,
      data: { id, groupId }
    });
    res.json({ success: true, id });
  } catch (err) {
    console.error("Error in DELETE /gallery/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/tasks", async (req, res) => {
  try {
    const groupId = req.query.groupId;
    const eventId = req.query.eventId;
    let sql = `
      SELECT t.id, t.group_id as "groupId", t.event_id as "eventId", t.title, t.quantity,
             t.assigned_to_id as "assignedToId",
             u.name as "assignedToName",
             u.avatar as "assignedToAvatar",
             t.completed, t.category,
             t.created_by as "createdBy",
             t.created_at as "createdAt"
      FROM logistics_tasks t
      LEFT JOIN users u ON t.assigned_to_id = u.id
    `;
    const params = [];
    if (groupId && eventId) {
      sql += ` WHERE t.group_id = $1 AND t.event_id = $2`;
      params.push(groupId, eventId);
    } else if (groupId) {
      sql += ` WHERE t.group_id = $1`;
      params.push(groupId);
    } else if (eventId) {
      sql += ` WHERE t.event_id = $1`;
      params.push(eventId);
    }
    sql += ` ORDER BY t.created_at ASC`;
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /tasks:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/tasks", async (req, res) => {
  try {
    const {
      groupId,
      eventId = null,
      title,
      quantity = "1",
      assignedToId = null,
      category = "Mat\xE9riel",
      createdBy
    } = req.body;
    if (!createdBy || createdBy === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    let finalEventId = eventId || null;
    if (!finalEventId && groupId) {
      const evRes = await query(
        `SELECT id FROM events WHERE group_id = $1 AND (end_datetime >= NOW() OR start_datetime >= NOW()) ORDER BY start_datetime ASC LIMIT 1`,
        [groupId]
      );
      if (evRes.rows.length > 0) {
        finalEventId = evRes.rows[0].id;
      } else {
        const anyEvRes = await query(`SELECT id FROM events WHERE group_id = $1 ORDER BY start_datetime DESC LIMIT 1`, [groupId]);
        if (anyEvRes.rows.length > 0) {
          finalEventId = anyEvRes.rows[0].id;
        }
      }
    }
    if (!finalEventId) {
      return res.status(400).json({ error: "Chaque \xE9l\xE9ment d'organisation et de mat\xE9riel doit \xEAtre obligatoirement rattach\xE9 \xE0 son \xE9v\xE9nement sp\xE9cifique (event_id)" });
    }
    const taskId = `task-${Date.now()}`;
    await query(
      `INSERT INTO logistics_tasks (id, group_id, event_id, title, quantity, assigned_to_id, completed, category, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, false, $7, $8, NOW())`,
      [taskId, groupId, finalEventId, title, quantity, assignedToId, category, createdBy]
    );
    let assignedToName = null;
    let assignedToAvatar = null;
    if (assignedToId) {
      const uRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [assignedToId]);
      if (uRes.rows.length > 0) {
        assignedToName = uRes.rows[0].name;
        assignedToAvatar = uRes.rows[0].avatar;
      }
    }
    const newTask = {
      id: taskId,
      groupId,
      eventId: finalEventId,
      title,
      quantity,
      assignedToId,
      assignedToName,
      assignedToAvatar,
      completed: false,
      category,
      createdBy,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    realtimeBroadcaster.broadcast({
      type: "task:created",
      groupId,
      data: newTask
    });
    res.json(newTask);
  } catch (err) {
    console.error("Error in POST /tasks:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/tasks/:id/toggle", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `UPDATE logistics_tasks
       SET completed = NOT completed
       WHERE id = $1
       RETURNING id, group_id as "groupId", completed`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Task not found" });
    }
    const row = result.rows[0];
    realtimeBroadcaster.broadcast({
      type: "task:toggled",
      groupId: row.groupId,
      data: { id: row.id, groupId: row.groupId, completed: row.completed }
    });
    res.json(row);
  } catch (err) {
    console.error("Error in PUT /tasks/:id/toggle:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/tasks/:id/claim", async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const tRes = await query(
      `UPDATE logistics_tasks
       SET assigned_to_id = $1
       WHERE id = $2
       RETURNING group_id as "groupId"`,
      [userId, id]
    );
    const uRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [userId]);
    const user = uRes.rows[0];
    const groupId = tRes.rows[0]?.groupId;
    const claimedData = {
      id,
      groupId,
      assignedToId: userId,
      assignedToName: user?.name || null,
      assignedToAvatar: user?.avatar || null
    };
    realtimeBroadcaster.broadcast({
      type: "task:claimed",
      groupId,
      data: claimedData
    });
    res.json(claimedData);
  } catch (err) {
    console.error("Error in PUT /tasks/:id/claim:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/tasks/:id/unclaim", async (req, res) => {
  try {
    const { id } = req.params;
    const tRes = await query(
      `UPDATE logistics_tasks
       SET assigned_to_id = NULL
       WHERE id = $1
       RETURNING group_id as "groupId"`,
      [id]
    );
    const groupId = tRes.rows[0]?.groupId;
    const unclaimedData = {
      id,
      groupId,
      assignedToId: null,
      assignedToName: null,
      assignedToAvatar: null
    };
    realtimeBroadcaster.broadcast({
      type: "task:unclaimed",
      groupId,
      data: unclaimedData
    });
    res.json(unclaimedData);
  } catch (err) {
    console.error("Error in PUT /tasks/:id/unclaim:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM logistics_tasks WHERE id = $1`, [id]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM logistics_tasks WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "task:deleted",
      groupId,
      data: { id, groupId }
    });
    res.json({ success: true, id });
  } catch (err) {
    console.error("Error in DELETE /tasks/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/expenses", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const groupId = req.query.groupId;
    let sql = `
      SELECT e.id, e.group_id as "groupId", e.event_id as "eventId", e.title, e.amount::float as amount,
             e.paid_by_id as "paidById",
             COALESCE(u.name, 'Utilisateur supprim\xE9') as "paidByName",
             COALESCE(u.avatar, '') as "paidByAvatar",
             e.category, e.date::text as date,
             e.split_mode as "splitMode",
             COALESCE(e.participant_ids, '[]'::jsonb) as "participantIds",
             COALESCE(e.shares_snapshot, '{}'::jsonb) as "sharesSnapshot",
             e.created_at as "createdAt"
      FROM expenses e
      LEFT JOIN users u ON e.paid_by_id = u.id
    `;
    const params = [];
    if (groupId) {
      sql += ` WHERE e.group_id = $1`;
      params.push(groupId);
    }
    sql += ` ORDER BY e.date DESC, e.created_at DESC`;
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /expenses:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/expenses", async (req, res) => {
  try {
    await ensureLot70ASchema();
    const {
      groupId,
      eventId = null,
      title,
      amount,
      paidById,
      category = "Autre",
      date = (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      splitMode = "all",
      participantIds = [],
      sharesSnapshot = {}
    } = req.body;
    if (!paidById || paidById === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const id = `exp-${Date.now()}`;
    await query(
      `INSERT INTO expenses (id, group_id, event_id, title, amount, paid_by_id, category, date, split_mode, participant_ids, shares_snapshot, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
      [
        id,
        groupId,
        eventId || null,
        title,
        amount,
        paidById,
        category,
        date,
        splitMode,
        JSON.stringify(participantIds),
        JSON.stringify(sharesSnapshot)
      ]
    );
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [paidById]);
    const user = userRes.rows[0];
    const newExpense = {
      id,
      groupId,
      title,
      amount: Number(amount),
      paidById,
      paidByName: user?.name || "Utilisateur supprim\xE9",
      paidByAvatar: user?.avatar || "",
      category,
      date,
      splitMode,
      participantIds,
      sharesSnapshot,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    realtimeBroadcaster.broadcast({
      type: "expense:created",
      groupId,
      data: newExpense
    });
    res.json(newExpense);
  } catch (err) {
    console.error("Error in POST /expenses:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/expenses/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      amount,
      paidById,
      category,
      date,
      splitMode,
      participantIds,
      sharesSnapshot
    } = req.body;
    const existingRes = await query(`SELECT * FROM expenses WHERE id = $1`, [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: "D\xE9pense introuvable" });
    }
    const existing = existingRes.rows[0];
    const updatedTitle = title !== void 0 ? title : existing.title;
    const updatedAmount = amount !== void 0 ? Number(amount) : existing.amount;
    const updatedPaidById = paidById !== void 0 ? paidById : existing.paid_by_id;
    const updatedCategory = category !== void 0 ? category : existing.category;
    const updatedDate = date !== void 0 ? date : existing.date;
    const updatedSplitMode = splitMode !== void 0 ? splitMode : existing.split_mode;
    const updatedParticipantIds = participantIds !== void 0 ? participantIds : existing.participant_ids;
    const updatedSharesSnapshot = sharesSnapshot !== void 0 ? sharesSnapshot : existing.shares_snapshot;
    await query(
      `UPDATE expenses
       SET title = $1, amount = $2, paid_by_id = $3, category = $4, date = $5,
           split_mode = $6, participant_ids = $7, shares_snapshot = $8
       WHERE id = $9`,
      [
        updatedTitle,
        updatedAmount,
        updatedPaidById,
        updatedCategory,
        updatedDate,
        updatedSplitMode,
        JSON.stringify(updatedParticipantIds),
        JSON.stringify(updatedSharesSnapshot),
        id
      ]
    );
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [updatedPaidById]);
    const user = userRes.rows[0];
    const paidByName = user?.name || "Utilisateur supprim\xE9";
    const updatedExpense = {
      id,
      groupId: existing.group_id,
      title: updatedTitle,
      amount: Number(updatedAmount),
      paidById: updatedPaidById,
      paidByName,
      paidByAvatar: user?.avatar || "",
      category: updatedCategory,
      date: updatedDate,
      splitMode: updatedSplitMode,
      participantIds: updatedParticipantIds,
      sharesSnapshot: updatedSharesSnapshot,
      createdAt: existing.created_at
    };
    realtimeBroadcaster.broadcast({
      type: "expense:updated",
      groupId: existing.group_id,
      data: updatedExpense
    });
    res.json(updatedExpense);
  } catch (err) {
    console.error("Error in PUT /expenses/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/expenses/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await query(`SELECT group_id as "groupId" FROM expenses WHERE id = $1`, [id]);
    const groupId = existing.rows[0]?.groupId;
    await query(`DELETE FROM expenses WHERE id = $1`, [id]);
    realtimeBroadcaster.broadcast({
      type: "expense:deleted",
      groupId,
      data: { id, groupId }
    });
    res.json({ success: true, id });
  } catch (err) {
    console.error("Error in DELETE /expenses/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/settlements", async (req, res) => {
  try {
    const groupId = req.query.groupId;
    let sql = `
      SELECT s.id, s.group_id as "groupId", s.from_user_id as "fromUserId", s.to_user_id as "toUserId",
             s.amount::float as amount, s.status, s.settled_at as "settledAt",
             s.created_at as "createdAt", s.updated_at as "updatedAt",
             COALESCE(u1.name, u1.handle, 'Membre') as "fromUserFirstName",
             '' as "fromUserLastName",
             COALESCE(u1.name, u1.handle, 'Membre') as "fromUserName",
             COALESCE(u1.name, u1.handle, 'Membre') as name,
             COALESCE(u1.avatar, '') as "fromUserAvatar",
             COALESCE(u2.name, u2.handle, 'Membre') as "toUserFirstName",
             '' as "toUserLastName",
             COALESCE(u2.name, u2.handle, 'Membre') as "toUserName",
             COALESCE(u2.avatar, '') as "toUserAvatar"
      FROM debt_settlements s
      LEFT JOIN users u1 ON s.from_user_id = u1.id
      LEFT JOIN users u2 ON s.to_user_id = u2.id
    `;
    const params = [];
    if (groupId) {
      sql += ` WHERE s.group_id = $1`;
      params.push(groupId);
    }
    sql += ` ORDER BY COALESCE(s.settled_at, s.updated_at, s.created_at) DESC`;
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /settlements:", err);
    res.status(500).json({ error: err.message });
  }
});
var handleSettlementToggle = async (req, res) => {
  try {
    const {
      id,
      groupId,
      fromUserId,
      toUserId,
      amount,
      status = "settled"
    } = req.body;
    if (!fromUserId || !toUserId) {
      return res.status(400).json({ error: "fromUserId and toUserId are required" });
    }
    const cleanGroupId = groupId || "group-current";
    const settlementId = id || `settle_${cleanGroupId}_${fromUserId}_${toUserId}`;
    const newStatus = status;
    const settledAt = newStatus === "settled" ? (/* @__PURE__ */ new Date()).toISOString() : null;
    await query(
      `INSERT INTO debt_settlements (id, group_id, from_user_id, to_user_id, amount, status, settled_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (id) DO UPDATE SET
         status = EXCLUDED.status,
         settled_at = EXCLUDED.settled_at,
         amount = EXCLUDED.amount,
         updated_at = NOW()`,
      [settlementId, cleanGroupId, fromUserId, toUserId, amount, newStatus, settledAt]
    );
    const fullResult = await query(
      `SELECT s.id, s.group_id as "groupId", s.from_user_id as "fromUserId", s.to_user_id as "toUserId",
              s.amount::float as amount, s.status, s.settled_at as "settledAt",
              s.created_at as "createdAt", s.updated_at as "updatedAt",
              COALESCE(u1.name, u1.handle, 'Membre') as "fromUserFirstName",
              '' as "fromUserLastName",
              COALESCE(u1.name, u1.handle, 'Membre') as "fromUserName",
              COALESCE(u1.name, u1.handle, 'Membre') as name,
              COALESCE(u1.avatar, '') as "fromUserAvatar",
              COALESCE(u2.name, u2.handle, 'Membre') as "toUserFirstName",
              '' as "toUserLastName",
              COALESCE(u2.name, u2.handle, 'Membre') as "toUserName",
              COALESCE(u2.avatar, '') as "toUserAvatar"
       FROM debt_settlements s
       LEFT JOIN users u1 ON s.from_user_id = u1.id
       LEFT JOIN users u2 ON s.to_user_id = u2.id
       WHERE s.id = $1`,
      [settlementId]
    );
    const settlement = fullResult.rows[0];
    if (cleanGroupId && cleanGroupId !== "group-current") {
      realtimeBroadcaster.broadcast({
        type: "settlement:updated",
        groupId: cleanGroupId,
        data: settlement
      });
    } else {
      realtimeBroadcaster.broadcast({
        type: "settlement:updated",
        data: settlement
      });
    }
    realtimeBroadcaster.broadcast({
      type: "settlement:updated",
      userId: fromUserId,
      data: settlement
    });
    realtimeBroadcaster.broadcast({
      type: "settlement:updated",
      userId: toUserId,
      data: settlement
    });
    res.json(settlement);
  } catch (err) {
    console.error("Error in POST /settlements/toggle:", err);
    res.status(500).json({ error: err.message });
  }
};
apiRouter.post("/settlements/toggle", handleSettlementToggle);
apiRouter.post("/settlements/settle", handleSettlementToggle);
apiRouter.post("/settlements", handleSettlementToggle);
apiRouter.get("/notifications", async (req, res) => {
  try {
    const userId = req.query.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const result = await query(
      `SELECT id, user_id as "userId", type, title, message, timestamp, read,
              group_id as "groupId", event_id as "eventId"
       FROM notifications
       WHERE user_id = $1
       ORDER BY timestamp DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /notifications:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/notifications/read-all", async (req, res) => {
  try {
    const userId = req.body.userId?.trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    await query(`UPDATE notifications SET read = true WHERE user_id = $1`, [userId]);
    realtimeBroadcaster.broadcast({
      type: "notification:read_all",
      userId,
      data: { userId }
    });
    res.json({ success: true });
  } catch (err) {
    console.error("Error in PUT /notifications/read-all:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/notifications/:id/read", async (req, res) => {
  try {
    const { id } = req.params;
    const notifRes = await query(`UPDATE notifications SET read = true WHERE id = $1 RETURNING user_id as "userId"`, [id]);
    const userId = notifRes.rows[0]?.userId;
    realtimeBroadcaster.broadcast({
      type: "notification:read",
      userId,
      data: { id, userId }
    });
    res.json({ success: true, id });
  } catch (err) {
    console.error("Error in PUT /notifications/:id/read:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/notifications/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const notifRes = await query(`DELETE FROM notifications WHERE id = $1 RETURNING user_id as "userId"`, [id]);
    const userId = notifRes.rows[0]?.userId;
    realtimeBroadcaster.broadcast({
      type: "notification:dismissed",
      userId,
      data: { id, userId }
    });
    res.json({ success: true, id });
  } catch (err) {
    console.error("Error in DELETE /notifications/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/invitations/send-email", async (req, res) => {
  try {
    const { emails, toEmail, senderName, groupName, inviteLink, groupId, senderId } = req.body;
    if (!senderId || senderId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const rawEmails = Array.isArray(emails) ? emails : typeof toEmail === "string" && toEmail ? [toEmail] : [];
    const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const cleaned = rawEmails.map((e) => typeof e === "string" ? e.trim().toLowerCase() : "").filter((e) => EMAIL_REGEX.test(e));
    const uniqueEmails = [...new Set(cleaned)];
    if (uniqueEmails.length === 0) {
      return res.status(400).json({ error: "Veuillez renseigner au moins une adresse e-mail valide" });
    }
    const fallbackBaseUrl = getRequestAppUrl(req);
    const baseLink = inviteLink || (groupId ? `${fallbackBaseUrl}/join/${groupId}` : fallbackBaseUrl);
    const emailBatchPayload = [];
    const createdInvitations = [];
    for (const email of uniqueEmails) {
      const invId = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const token = crypto2.randomUUID();
      try {
        await query(
          `INSERT INTO invitations (id, token, email, group_id, inviter_id, type, status, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW())`,
          [invId, token, email, groupId || null, senderId, groupId ? "group" : "friend"]
        );
      } catch (dbErr) {
        console.warn("Could not insert invitation in DB:", dbErr);
      }
      const separator = baseLink.includes("?") ? "&" : "?";
      const personalLink = `${baseLink}${separator}token=${token}`;
      emailBatchPayload.push({
        toEmail: email,
        senderName: senderName || "Un ami",
        groupName,
        inviteLink: personalLink,
        token
      });
      createdInvitations.push({ id: invId, token, email, inviteLink: personalLink });
    }
    const sendResult = await emailService.sendBatchInvitations(emailBatchPayload);
    res.json({
      success: sendResult.success,
      count: uniqueEmails.length,
      results: sendResult.results,
      invitations: createdInvitations
    });
  } catch (err) {
    console.error("Error sending invitation emails:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get(["/invitations/:token", "/groups/join/:token"], async (req, res) => {
  try {
    const { token } = req.params;
    const cleanId = token.replace(/^group-/, "");
    const altGroupId = `group-${cleanId}`;
    const invRes = await query(
      `SELECT i.id, i.token, i.email, i.group_id as "groupId", i.inviter_id as "inviterId",
              i.type, i.status, i.created_at as "createdAt",
              g.name as "groupName", g.description as "groupDescription", g.cover_image as "groupCoverImage",
              u.name as "inviterFirstName", '' as "inviterLastName", u.name as "inviterName", u.avatar as "inviterAvatar"
       FROM invitations i
       LEFT JOIN groups g ON i.group_id = g.id
       LEFT JOIN users u ON i.inviter_id = u.id
       WHERE i.token = $1`,
      [token]
    );
    let invitationData = null;
    if (invRes.rows.length > 0) {
      invitationData = invRes.rows[0];
    } else {
      const groupRes = await query(
        `SELECT g.id as "groupId", g.name as "groupName", g.description as "groupDescription", g.cover_image as "groupCoverImage",
                'group' as "type", 'active' as "status", g.created_at as "createdAt"
         FROM groups g
         WHERE g.id = $1 OR g.id = $2 OR g.id = $3`,
        [token, cleanId, altGroupId]
      );
      if (groupRes.rows.length > 0) {
        invitationData = {
          id: `inv-${groupRes.rows[0].groupId}`,
          token,
          ...groupRes.rows[0]
        };
      }
    }
    if (!invitationData) {
      return res.status(404).json({ error: "Invitation introuvable ou expir\xE9e" });
    }
    invitationData.currency = "EUR";
    invitationData.members = [];
    invitationData.virtualMembers = [];
    if (invitationData.groupId) {
      const membersRes = await query(
        `SELECT gm.group_id as "groupId", u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
                u.name, u.handle, u.avatar, u.shares, gm.role,
                COALESCE(u.is_deleted, false) as "isDeleted",
                CASE WHEN (u.id LIKE 'user-virt-%' OR gm.user_id LIKE 'user-virt-%') THEN true ELSE false END as "isVirtual"
         FROM group_members gm
         JOIN users u ON gm.user_id = u.id
         WHERE gm.group_id = $1
           AND COALESCE(u.is_deleted, false) = false
           AND NOT (u.name ILIKE 'Utilisateur%' AND u.name ILIKE '%supprim\xE9%')
         ORDER BY gm.joined_at ASC`,
        [invitationData.groupId]
      );
      const members = membersRes.rows.map((m) => {
        const isVirt = Boolean(m.isVirtual || (m.id || "").startsWith("user-virt-") || (m.userId || "").startsWith("user-virt-"));
        return {
          id: m.id,
          userId: m.userId,
          firstName: m.firstName,
          lastName: m.lastName,
          name: m.name.trim(),
          handle: m.handle,
          avatar: m.avatar,
          shares: m.shares,
          role: m.role,
          isVirtual: isVirt,
          isDeleted: Boolean(m.isDeleted)
        };
      });
      invitationData.members = members;
      invitationData.virtualMembers = members.filter(
        (m) => m.isVirtual && !m.isDeleted && !m.name.toLowerCase().includes("utilisateur supprim\xE9") && !m.firstName.toLowerCase().includes("utilisateur supprim\xE9")
      );
    }
    return res.json(invitationData);
  } catch (err) {
    console.error("Error in GET /invitations/:token:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post(["/invitations/:token/accept", "/groups/join/:token/accept"], async (req, res) => {
  try {
    const { token } = req.params;
    const { userId } = req.body;
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const cleanId = token.replace(/^group-/, "");
    const altGroupId = `group-${cleanId}`;
    const invRes = await query(
      `SELECT id, token, email, group_id as "groupId", inviter_id as "inviterId", type, status
       FROM invitations
       WHERE token = $1`,
      [token]
    );
    let invitation = null;
    if (invRes.rows.length > 0) {
      invitation = invRes.rows[0];
    } else {
      const groupRes = await query(
        `SELECT id as "groupId", name as "groupName", 'group' as "type", 'active' as "status"
         FROM groups WHERE id = $1 OR id = $2 OR id = $3`,
        [token, cleanId, altGroupId]
      );
      if (groupRes.rows.length > 0) {
        invitation = groupRes.rows[0];
      }
    }
    if (!invitation) {
      return res.status(404).json({ error: "Invitation introuvable" });
    }
    if (invitation.groupId) {
      await query(
        `INSERT INTO group_members (group_id, user_id, role, joined_at)
         VALUES ($1, $2, 'member', NOW())
         ON CONFLICT (group_id, user_id) DO NOTHING`,
        [invitation.groupId, userId]
      );
      const updatedGroupRes = await query(
        `SELECT g.id, g.name, g.description, g.cover_image as "coverImage", g.created_at as "createdAt"
         FROM groups g WHERE g.id = $1`,
        [invitation.groupId]
      );
      const membersRes = await query(
        `SELECT u.id, u.id as "userId", u.name as "firstName", '' as "lastName",
                u.name, u.handle, u.avatar, u.shares, gm.role,
                COALESCE(u.is_deleted, false) as "isDeleted",
                CASE WHEN (u.id LIKE 'user-virt-%' OR gm.user_id LIKE 'user-virt-%') THEN true ELSE false END as "isVirtual"
         FROM group_members gm
         JOIN users u ON gm.user_id = u.id
         WHERE gm.group_id = $1
           AND COALESCE(u.is_deleted, false) = false
           AND NOT (u.name ILIKE 'Utilisateur%' AND u.name ILIKE '%supprim\xE9%')
         ORDER BY gm.joined_at ASC`,
        [invitation.groupId]
      );
      const members = membersRes.rows.map((m) => ({
        id: m.id,
        userId: m.userId,
        firstName: m.firstName,
        lastName: m.lastName,
        name: m.name.trim(),
        handle: m.handle,
        avatar: m.avatar,
        shares: m.shares,
        role: m.role,
        isVirtual: Boolean(m.isVirtual || (m.id || "").startsWith("user-virt-") || (m.userId || "").startsWith("user-virt-")),
        isDeleted: Boolean(m.isDeleted)
      }));
      const fullGroup = {
        ...updatedGroupRes.rows[0],
        currency: "EUR",
        members,
        virtualMembers: members.filter(
          (m) => m.isVirtual && !m.isDeleted && !m.name.toLowerCase().includes("utilisateur supprim\xE9")
        )
      };
      realtimeBroadcaster.broadcast({
        type: "group:updated",
        groupId: invitation.groupId,
        data: fullGroup
      });
      const addedMember = membersRes.rows.find((m) => (m.userId || m.id) === userId);
      realtimeBroadcaster.broadcast({
        type: "group:member_added",
        groupId: invitation.groupId,
        data: {
          groupId: invitation.groupId,
          userId,
          member: addedMember || { id: userId, userId, role: "member" }
        }
      });
    }
    if (invitation.type === "friend" && invitation.inviterId && invitation.inviterId !== userId) {
      await query(
        `INSERT INTO friends (user_id, friend_id, status)
         VALUES ($1, $2, 'accepted')
         ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
        [invitation.inviterId, userId]
      );
      await query(
        `INSERT INTO friends (user_id, friend_id, status)
         VALUES ($1, $2, 'accepted')
         ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
        [userId, invitation.inviterId]
      );
    }
    if (invRes.rows.length > 0) {
      await query(`UPDATE invitations SET status = 'accepted' WHERE token = $1`, [token]);
    }
    res.json({
      success: true,
      invitation,
      userId
    });
  } catch (err) {
    console.error("Error in POST /invitations/:token/accept:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/push/register", async (req, res) => {
  try {
    const { userId, token, platform = "mobile" } = req.body;
    if (!userId || !token) {
      return res.status(400).json({ error: "userId et token sont requis" });
    }
    const id = `push-${userId}-${crypto2.createHash("md5").update(token).digest("hex").substring(0, 12)}`;
    await query(
      `INSERT INTO device_push_tokens (id, user_id, token, platform, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, token) DO UPDATE SET updated_at = NOW(), platform = EXCLUDED.platform`,
      [id, userId, token, platform]
    );
    res.json({ success: true, id, userId, platform });
  } catch (err) {
    console.error("Error in POST /push/register:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/reminders/send-email", async (req, res) => {
  try {
    const { toEmail, eventTitle, startDateTime, location, gpsUrl } = req.body;
    if (!toEmail || !eventTitle || !startDateTime) {
      return res.status(400).json({ error: "toEmail, eventTitle and startDateTime are required" });
    }
    const result = await emailService.sendEventReminder({
      toEmail,
      eventTitle,
      startDateTime,
      location,
      gpsUrl
    });
    res.json(result);
  } catch (err) {
    console.error("Error sending reminder email:", err);
    res.status(500).json({ error: err.message });
  }
});
var activeCallsMap = /* @__PURE__ */ new Map();
function formatDurationHuman(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs}s`;
}
apiRouter.get("/calls/active/:groupId", async (req, res) => {
  try {
    const { groupId } = req.params;
    const call = activeCallsMap.get(groupId);
    if (call && call.active) {
      return res.json({ active: true, call });
    }
    return res.json({ active: false, call: null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/start", async (req, res) => {
  try {
    const { groupId, type = "audio", initiatorId } = req.body;
    if (!groupId || !initiatorId) {
      return res.status(400).json({ error: "groupId et initiatorId sont requis" });
    }
    const userRes = await query(`SELECT name, avatar FROM users WHERE id = $1`, [initiatorId]);
    const user = userRes.rows[0] || { name: "Membre", avatar: "" };
    const initiatorName = user.name?.trim() || "Membre";
    const groupRes = await query(`SELECT name FROM groups WHERE id = $1`, [groupId]);
    const groupName = groupRes.rows[0]?.name || "Groupe";
    const callId = `call-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const callSession = {
      callId,
      groupId,
      groupName,
      type,
      initiatorId,
      initiatorName,
      initiatorAvatar: user.avatar || "",
      startedAt: nowIso,
      participants: [
        {
          userId: initiatorId,
          userName: initiatorName,
          userAvatar: user.avatar || "",
          joinedAt: nowIso,
          muted: false,
          videoOff: type === "audio"
        }
      ],
      allJoinedUserIds: [initiatorId],
      declinedUserIds: [],
      active: true,
      status: "ringing"
      // 'ringing' | 'connected' | 'ended'
    };
    activeCallsMap.set(groupId, callSession);
    realtimeBroadcaster.broadcast({
      type: "call:started",
      groupId,
      data: callSession
    });
    const notifTitle = type === "video" ? `\u{1F4F9} Appel vid\xE9o \u2022 ${groupName}` : `\u{1F4DE} Appel audio \u2022 ${groupName}`;
    const notifBody = `${initiatorName} a lanc\xE9 un ${type === "video" ? "appel vid\xE9o" : "appel audio"}`;
    realtimeBroadcaster.broadcast({
      type: "notification:created",
      groupId,
      data: {
        id: `notif-${Date.now()}`,
        type: "chat",
        title: notifTitle,
        message: notifBody,
        groupId,
        timestamp: nowIso,
        read: false,
        isCall: true,
        callId,
        callType: type,
        initiatorName
      }
    });
    const msgId = `msg-${Date.now()}`;
    const msgText = `${type === "video" ? "\u{1F4F9}" : "\u{1F4DE}"} ${initiatorName} a d\xE9marr\xE9 un ${type === "video" ? "appel vid\xE9o" : "appel audio"}`;
    await query(
      `INSERT INTO chat_messages (id, group_id, sender_id, timestamp, text, is_system, system_type, read_by, reactions)
       VALUES ($1, $2, $3, NOW(), $4, true, 'call', $5, $6)`,
      [
        msgId,
        groupId,
        initiatorId,
        msgText,
        JSON.stringify([initiatorId]),
        JSON.stringify([])
      ]
    );
    realtimeBroadcaster.broadcast({
      type: "message:created",
      groupId,
      data: {
        id: msgId,
        groupId,
        senderId: initiatorId,
        senderName: initiatorName,
        senderAvatar: user.avatar || "",
        timestamp: nowIso,
        text: msgText,
        readBy: [initiatorId],
        reactions: [],
        isSystem: true,
        systemType: "call",
        callType: type,
        callId
      }
    });
    res.json({ success: true, call: callSession });
  } catch (err) {
    console.error("Error in POST /calls/start:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/join", async (req, res) => {
  try {
    const { groupId, callId, user } = req.body;
    let session = activeCallsMap.get(groupId);
    if (!session || !session.active) {
      return res.status(404).json({ error: "Aucun appel actif dans ce groupe" });
    }
    const userId = user.id || user.userId;
    const userName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.name || "Membre";
    const userAvatar = user.avatar || "";
    const alreadyInCall = session.participants.some((p) => p.userId === userId);
    const participant = {
      userId,
      userName,
      userAvatar,
      joinedAt: (/* @__PURE__ */ new Date()).toISOString(),
      muted: false,
      videoOff: session.type === "audio"
    };
    if (!alreadyInCall) {
      session.participants.push(participant);
      if (!session.allJoinedUserIds.includes(userId)) {
        session.allJoinedUserIds.push(userId);
      }
    }
    session.declinedUserIds = (session.declinedUserIds || []).filter((id) => id !== userId);
    session.status = "connected";
    realtimeBroadcaster.broadcast({
      type: "call:joined",
      groupId,
      data: {
        callId: session.callId,
        groupId,
        participant,
        participants: session.participants
      }
    });
    res.json({ success: true, call: session });
  } catch (err) {
    console.error("Error in POST /calls/join:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/decline", async (req, res) => {
  try {
    const { groupId, callId, userId } = req.body;
    let session = activeCallsMap.get(groupId);
    if (session && session.active) {
      if (!session.declinedUserIds) session.declinedUserIds = [];
      if (!session.declinedUserIds.includes(userId)) {
        session.declinedUserIds.push(userId);
      }
      realtimeBroadcaster.broadcast({
        type: "call:declined",
        groupId,
        data: { callId, groupId, userId }
      });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/timeout", async (req, res) => {
  try {
    const { groupId, callId } = req.body;
    let session = activeCallsMap.get(groupId);
    if (session && session.active && session.participants.length <= 1) {
      session.active = false;
      activeCallsMap.delete(groupId);
      const msgId = `msg-${Date.now()}`;
      const msgText = session.type === "video" ? "Appel vid\xE9o manqu\xE9" : "Appel audio manqu\xE9";
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      await query(
        `INSERT INTO chat_messages (id, group_id, sender_id, timestamp, text, is_system, system_type, read_by, reactions)
         VALUES ($1, $2, $3, NOW(), $4, true, 'call', $5, $6)`,
        [
          msgId,
          groupId,
          session.initiatorId,
          msgText,
          JSON.stringify([session.initiatorId]),
          JSON.stringify([])
        ]
      );
      realtimeBroadcaster.broadcast({
        type: "message:created",
        groupId,
        data: {
          id: msgId,
          groupId,
          senderId: session.initiatorId,
          senderName: session.initiatorName,
          senderAvatar: session.initiatorAvatar,
          timestamp: nowIso,
          text: msgText,
          readBy: [session.initiatorId],
          reactions: [],
          isSystem: true,
          systemType: "call"
        }
      });
      realtimeBroadcaster.broadcast({
        type: "call:ended",
        groupId,
        data: { callId, groupId, reason: "missed" }
      });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post(["/calls/update-state", "/calls/state"], async (req, res) => {
  try {
    const { groupId, callId, userId, muted, isMuted, isSpeaking, videoOff } = req.body;
    const effectiveMuted = isMuted !== void 0 ? isMuted : muted;
    const session = activeCallsMap.get(groupId);
    if (session && session.active) {
      const p = session.participants.find((part) => part.userId === userId);
      if (p) {
        if (effectiveMuted !== void 0) {
          p.muted = effectiveMuted;
          p.isMuted = effectiveMuted;
        }
        if (isSpeaking !== void 0) p.isSpeaking = isSpeaking;
        if (videoOff !== void 0) p.videoOff = videoOff;
      }
      realtimeBroadcaster.broadcast({
        type: "call:state_updated",
        groupId,
        data: {
          callId,
          groupId,
          userId,
          muted: effectiveMuted,
          isMuted: effectiveMuted,
          isSpeaking,
          videoOff,
          participants: session.participants
        }
      });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/signal", async (req, res) => {
  try {
    const { groupId, callId, fromUserId, toUserId, signal } = req.body;
    realtimeBroadcaster.broadcast({
      type: "call:signal",
      groupId,
      userId: toUserId,
      data: {
        callId,
        groupId,
        fromUserId,
        toUserId,
        signal
      }
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/calls/leave", async (req, res) => {
  try {
    const { groupId, callId, userId } = req.body;
    const session = activeCallsMap.get(groupId);
    if (session) {
      session.participants = session.participants.filter((p) => p.userId !== userId);
      const hadMultipleJoined = (session.allJoinedUserIds || []).length >= 2;
      const shouldAutoClose = session.participants.length === 0 || hadMultipleJoined && session.participants.length <= 1;
      if (shouldAutoClose) {
        session.active = false;
        activeCallsMap.delete(groupId);
        const durationSecs = Math.max(1, Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1e3));
        const participantsCount = (session.allJoinedUserIds || []).length;
        const durationStr = formatDurationHuman(durationSecs);
        const summaryText = participantsCount <= 1 ? session.type === "video" ? "Appel vid\xE9o manqu\xE9" : "Appel audio manqu\xE9" : session.type === "video" ? `Appel vid\xE9o termin\xE9 \u2022 ${durationStr}` : `Appel audio termin\xE9 \u2022 ${durationStr}`;
        const msgId = `msg-${Date.now()}`;
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        await query(
          `INSERT INTO chat_messages (id, group_id, sender_id, timestamp, text, is_system, system_type, read_by, reactions)
           VALUES ($1, $2, $3, NOW(), $4, true, 'call', $5, $6)`,
          [
            msgId,
            groupId,
            session.initiatorId,
            summaryText,
            JSON.stringify([]),
            JSON.stringify([])
          ]
        );
        realtimeBroadcaster.broadcast({
          type: "message:created",
          groupId,
          data: {
            id: msgId,
            groupId,
            senderId: session.initiatorId,
            senderName: session.initiatorName,
            senderAvatar: session.initiatorAvatar,
            timestamp: nowIso,
            text: summaryText,
            readBy: [],
            reactions: [],
            isSystem: true,
            systemType: "call"
          }
        });
        realtimeBroadcaster.broadcast({
          type: "call:ended",
          groupId,
          data: { callId, groupId, durationStr, participantsCount }
        });
      } else {
        realtimeBroadcaster.broadcast({
          type: "call:participant_left",
          groupId,
          data: { callId, groupId, userId, participants: session.participants }
        });
        if (session.participants.length === 1) {
          realtimeBroadcaster.broadcast({
            type: "call:solitary_participant",
            groupId,
            data: { callId, groupId, remainingParticipantId: session.participants[0].userId }
          });
        }
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/contact", async (req, res) => {
  try {
    const { name, email, subject, message, website, website_hp, honeypot } = req.body;
    if (website || website_hp || honeypot) {
      console.warn("[Anti-Spam] Message de contact bloqu\xE9 : champ pi\xE8ge honeypot d\xE9tect\xE9");
      return res.status(400).json({ error: "Validation \xE9chou\xE9e (tentative automatis\xE9e d\xE9tect\xE9e)" });
    }
    if (!name || !name.trim() || !email || !email.trim() || !message || !message.trim()) {
      return res.status(400).json({ error: "Le nom, l\u2019adresse e-mail et le message sont obligatoires." });
    }
    console.log(`[Contact Form] Nouveau message de ${name} (${email}) - Sujet: ${subject || "G\xE9n\xE9ral"} : ${message.trim().slice(0, 100)}`);
    res.json({
      success: true,
      message: "Votre message a bien \xE9t\xE9 envoy\xE9. Nous vous r\xE9pondrons dans les plus brefs d\xE9lais."
    });
  } catch (err) {
    console.error("Error in POST /contact:", err);
    res.status(500).json({ error: err.message });
  }
});
var getAdminEmailsList = () => {
  try {
    const envAdmin = typeof process.env.ADMIN_EMAIL === "string" ? process.env.ADMIN_EMAIL : "";
    const fallbackAdmins = ["contact@outlys.fr", "boisson.ana@gmail.com"];
    const merged = envAdmin.trim() ? `${envAdmin.trim()},${fallbackAdmins.join(",")}` : fallbackAdmins.join(",");
    return merged.split(/[,;\s]+/).map((e) => typeof e === "string" ? e.trim().toLowerCase() : "").filter((e) => typeof e === "string" && e.length > 0 && typeof e.includes === "function" && e.includes("@"));
  } catch {
    return ["contact@outlys.fr", "boisson.ana@gmail.com"];
  }
};
var verifyAdminRequest = async (req, res) => {
  const userId = (req.headers["x-user-id"] || req.query.userId || req.body?.userId)?.trim();
  if (!userId || userId === "user-me") {
    res.status(401).json({ error: "Session non authentifi\xE9e" });
    return { ok: false };
  }
  const userRes = await query(
    `SELECT email FROM users WHERE id = $1 AND COALESCE(is_deleted, false) = false LIMIT 1`,
    [userId]
  );
  if (userRes.rows.length === 0) {
    res.status(401).json({ error: "Compte utilisateur introuvable ou inactif" });
    return { ok: false };
  }
  const userEmail = typeof userRes.rows[0]?.email === "string" ? userRes.rows[0].email.trim().toLowerCase() : "";
  const allowedAdmins = getAdminEmailsList();
  if (!userEmail || !Array.isArray(allowedAdmins) || !allowedAdmins.includes(userEmail)) {
    console.warn(`[AdminSite Security] Tentative d'acc\xE8s non autoris\xE9e par "${userEmail}"`);
    res.status(403).json({ error: "Acc\xE8s strictement r\xE9serv\xE9 \xE0 l\u2019administrateur." });
    return { ok: false };
  }
  return { ok: true, adminEmail: userEmail };
};
apiRouter.post("/reports", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const {
      reporterId,
      reporterName = "",
      targetType,
      targetId,
      targetUserId = null,
      targetLabel = "",
      groupId = null,
      reason,
      comment = ""
    } = req.body;
    if (!reporterId || reporterId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    if (!targetType || !targetId || !reason) {
      return res.status(400).json({ error: "Informations de signalement incompl\xE8tes." });
    }
    let finalReporterName = String(reporterName || "").trim();
    if (!finalReporterName) {
      const uRes = await query(`SELECT name FROM users WHERE id = $1`, [reporterId]);
      finalReporterName = uRes.rows[0]?.name || "Utilisateur";
    }
    const resolvedTargetUserId = await resolveReportTargetUserId({
      target_user_id: targetUserId ? String(targetUserId).trim() : null,
      target_type: String(targetType).trim(),
      target_id: String(targetId).trim()
    });
    const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO reports (id, reporter_id, reporter_name, target_type, target_id, target_user_id, target_label, group_id, reason, comment, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending', NOW(), NOW())`,
      [
        reportId,
        reporterId,
        finalReporterName,
        String(targetType).trim(),
        String(targetId).trim(),
        resolvedTargetUserId,
        String(targetLabel || "").trim().slice(0, 300),
        groupId ? String(groupId).trim() : null,
        String(reason).trim(),
        String(comment || "").trim().slice(0, 1e3)
      ]
    );
    res.json({
      success: true,
      id: reportId,
      message: "Merci, votre signalement a bien \xE9t\xE9 transmis \xE0 l\u2019\xE9quipe de mod\xE9ration."
    });
  } catch (err) {
    console.error("Error in POST /reports:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/blocks", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const userId = String(req.query.userId || req.headers["x-user-id"] || "").trim();
    if (!userId || userId === "user-me") {
      return res.json([]);
    }
    const result = await query(
      `SELECT blocked_id as "blockedId", blocked_name as "blockedName", created_at as "createdAt"
       FROM user_blocks
       WHERE blocker_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /blocks:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/blocks", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const { blockerId, blockedId, blockedName = "" } = req.body;
    if (!blockerId || blockerId === "user-me" || !blockedId) {
      return res.status(400).json({ error: "Identifiants requis pour bloquer un utilisateur." });
    }
    if (blockerId === blockedId) {
      return res.status(400).json({ error: "Vous ne pouvez pas vous bloquer vous-m\xEAme." });
    }
    let finalBlockedName = String(blockedName || "").trim();
    if (!finalBlockedName) {
      const uRes = await query(`SELECT name FROM users WHERE id = $1`, [blockedId]);
      finalBlockedName = uRes.rows[0]?.name || "Utilisateur";
    }
    await query(
      `INSERT INTO user_blocks (blocker_id, blocked_id, blocked_name, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (blocker_id, blocked_id) DO UPDATE SET blocked_name = EXCLUDED.blocked_name`,
      [blockerId, blockedId, finalBlockedName]
    );
    res.json({
      success: true,
      blockedId,
      blockedName: finalBlockedName
    });
  } catch (err) {
    console.error("Error in POST /blocks:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.delete("/blocks/:blockedId", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const { blockedId } = req.params;
    const blockerId = String(req.query.userId || req.headers["x-user-id"] || "").trim();
    if (!blockerId) {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    await query(`DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2`, [blockerId, blockedId]);
    res.json({ success: true, blockedId });
  } catch (err) {
    console.error("Error in DELETE /blocks/:blockedId:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/analytics/visit", async (_req, res) => {
  try {
    await ensureLot70BSchema();
    await query(
      `INSERT INTO daily_visits (visit_date, visit_count, updated_at)
       VALUES (CURRENT_DATE, 1, NOW())
       ON CONFLICT (visit_date)
       DO UPDATE SET visit_count = daily_visits.visit_count + 1, updated_at = NOW()`
    );
    res.json({ ok: true });
  } catch (err) {
    console.error("Error in POST /analytics/visit:", err);
    res.status(200).json({ ok: false });
  }
});
apiRouter.get("/admin/stats", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const userEmail = auth.adminEmail || "boisson.ana@gmail.com";
    const [
      usersCountRes,
      newUsers30dRes,
      recentActiveRes,
      eventsCountRes,
      groupsCountRes,
      photosCountRes,
      financialVolumeRes,
      messagesCountRes,
      groupMembersCountRes,
      visitsRes,
      pendingReportsRes
    ] = await Promise.all([
      query(`SELECT COUNT(*)::int as count FROM users WHERE COALESCE(is_deleted, false) = false`),
      query(`SELECT COUNT(*)::int as count FROM users WHERE COALESCE(is_deleted, false) = false AND NOT id LIKE 'user-virt-%' AND created_at >= NOW() - INTERVAL '30 days'`),
      query(`SELECT COUNT(*)::int as count FROM users WHERE COALESCE(is_deleted, false) = false AND (last_active_at >= NOW() - INTERVAL '7 days' OR created_at >= NOW() - INTERVAL '7 days')`),
      query(`SELECT COUNT(*)::int as count FROM events`),
      query(`SELECT COUNT(*)::int as count FROM groups`),
      query(`SELECT COUNT(*)::int as count FROM gallery_items`),
      query(`SELECT COALESCE(SUM(amount), 0)::float as sum FROM expenses`),
      query(`SELECT COUNT(*)::int as count FROM chat_messages`),
      query(`SELECT COUNT(*)::int as count FROM group_members`),
      query(`
        SELECT
          COALESCE(SUM(visit_count) FILTER (WHERE visit_date = CURRENT_DATE), 0)::int as today,
          COALESCE(SUM(visit_count) FILTER (WHERE visit_date >= CURRENT_DATE - INTERVAL '6 days'), 0)::int as "last7d",
          COALESCE(SUM(visit_count) FILTER (WHERE visit_date >= CURRENT_DATE - INTERVAL '29 days'), 0)::int as "last30d",
          COALESCE(SUM(visit_count) FILTER (WHERE visit_date >= CURRENT_DATE - INTERVAL '364 days'), 0)::int as "last12m"
        FROM daily_visits
      `).catch(() => ({ rows: [{ today: 0, last7d: 0, last30d: 0, last12m: 0 }] })),
      query(`SELECT COUNT(*)::int as count FROM reports WHERE status = 'pending'`).catch(() => ({ rows: [{ count: 0 }] }))
    ]);
    const totalGroups = groupsCountRes.rows[0]?.count || 0;
    const totalMembers = groupMembersCountRes.rows[0]?.count || 0;
    const avgGroupSize = totalGroups > 0 ? Math.round(totalMembers / totalGroups * 10) / 10 : 0;
    const financialVolume = Math.round((financialVolumeRes.rows[0]?.sum || 0) * 100) / 100;
    const totalMessages = messagesCountRes.rows[0]?.count || 0;
    const recentActiveUsers = recentActiveRes.rows[0]?.count || 0;
    const visitRow = visitsRes.rows[0] || { today: 0, last7d: 0, last30d: 0, last12m: 0 };
    res.json({
      success: true,
      adminEmail: userEmail,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      stats: {
        totalUsers: usersCountRes.rows[0]?.count || 0,
        newUsers30d: newUsers30dRes.rows[0]?.count || 0,
        recentActiveUsers,
        totalEvents: eventsCountRes.rows[0]?.count || 0,
        activeGroups: totalGroups,
        totalPhotos: photosCountRes.rows[0]?.count || 0,
        financialVolume,
        totalMessages,
        avgGroupSize,
        pendingReportsCount: pendingReportsRes.rows[0]?.count || 0,
        visits: {
          today: Number(visitRow.today) || 0,
          last7d: Number(visitRow.last7d) || 0,
          last30d: Number(visitRow.last30d) || 0,
          last12m: Number(visitRow.last12m) || 0
        }
      }
    });
  } catch (err) {
    console.error("Error in GET /admin/stats:", err);
    res.status(500).json({ error: err.message });
  }
});
var resolveReportTargetUserId = async (rep) => {
  if (rep.target_user_id && String(rep.target_user_id).trim()) {
    return String(rep.target_user_id).trim();
  }
  const tType = String(rep.target_type || "").trim();
  const tId = String(rep.target_id || "").trim();
  if (!tId) return null;
  if (tType === "user") return tId;
  if (tType === "event") {
    const r = await query(`SELECT organizer_id FROM events WHERE id = $1 LIMIT 1`, [tId]).catch(() => ({ rows: [] }));
    return r.rows[0]?.organizer_id || null;
  }
  if (tType === "message") {
    const r = await query(`SELECT sender_id FROM chat_messages WHERE id = $1 LIMIT 1`, [tId]).catch(() => ({ rows: [] }));
    return r.rows[0]?.sender_id || null;
  }
  if (tType === "photo") {
    const r = await query(`SELECT uploader_id FROM gallery_items WHERE id = $1 LIMIT 1`, [tId]).catch(() => ({ rows: [] }));
    return r.rows[0]?.uploader_id || null;
  }
  return null;
};
var fetchFormattedAdminReportById = async (reportId) => {
  const res = await query(
    `SELECT r.id, r.reporter_id as "reporterId", r.reporter_name as "reporterName",
            r.target_type as "targetType", r.target_id as "targetId",
            r.target_user_id as "targetUserId", r.target_label as "targetLabel",
            r.group_id as "groupId", r.reason, r.comment, r.status,
            r.action_taken as "actionTaken", r.action_at as "actionAt",
            r.warning_message as "warningMessage",
            r.created_at as "createdAt", r.updated_at as "updatedAt",
            u.name as "targetUserName", u.handle as "targetUserHandle",
            u.email as "targetUserEmail", (u.id IS NOT NULL) as "targetUserExists"
     FROM reports r
     LEFT JOIN users u ON r.target_user_id = u.id
     WHERE r.id = $1
     LIMIT 1`,
    [reportId]
  );
  return res.rows[0] || null;
};
apiRouter.get("/admin/reports", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const result = await query(
      `SELECT r.id, r.reporter_id as "reporterId", r.reporter_name as "reporterName",
              r.target_type as "targetType", r.target_id as "targetId",
              r.target_user_id as "targetUserId", r.target_label as "targetLabel",
              r.group_id as "groupId", r.reason, r.comment, r.status,
              r.action_taken as "actionTaken", r.action_at as "actionAt",
              r.warning_message as "warningMessage",
              r.created_at as "createdAt", r.updated_at as "updatedAt",
              u.name as "targetUserName", u.handle as "targetUserHandle",
              u.email as "targetUserEmail", (u.id IS NOT NULL) as "targetUserExists"
       FROM reports r
       LEFT JOIN users u ON r.target_user_id = u.id
       ORDER BY
         CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END ASC,
         r.created_at DESC
       LIMIT 200`
    );
    res.json({
      success: true,
      reports: result.rows
    });
  } catch (err) {
    console.error("Error in GET /admin/reports:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/admin/reports/:id", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const { id } = req.params;
    const { status } = req.body;
    if (!["pending", "resolved", "ignored"].includes(status)) {
      return res.status(400).json({ error: "Statut de mod\xE9ration invalide." });
    }
    const upd = await query(
      `UPDATE reports SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
      [status, id]
    );
    if (upd.rows.length === 0) {
      return res.status(404).json({ error: "Signalement introuvable." });
    }
    const report = await fetchFormattedAdminReportById(id);
    res.json({
      success: true,
      report
    });
  } catch (err) {
    console.error("Error in PUT /admin/reports/:id:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/admin/reports/:id/warn", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const { id } = req.params;
    const adminUserId = String(req.headers["x-user-id"] || req.query.userId || req.body?.userId || "admin").trim();
    const warningMessage = String(req.body?.message || "").trim();
    if (!warningMessage) {
      return res.status(400).json({ error: "Veuillez saisir le message d'avertissement." });
    }
    const repRes = await query(`SELECT * FROM reports WHERE id = $1 LIMIT 1`, [id]);
    if (repRes.rows.length === 0) {
      return res.status(404).json({ error: "Signalement introuvable." });
    }
    const rawReport = repRes.rows[0];
    const targetUserId = await resolveReportTargetUserId(rawReport);
    if (!targetUserId || targetUserId.startsWith("user-virt-")) {
      return res.status(400).json({ error: "Impossible d'identifier un compte membre associ\xE9 \xE0 ce signalement." });
    }
    const userRes = await query(
      `SELECT id, name, handle, email, avatar FROM users WHERE id = $1 AND COALESCE(is_deleted, false) = false LIMIT 1`,
      [targetUserId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: "Le compte utilisateur cibl\xE9 n'existe plus." });
    }
    const targetUser = userRes.rows[0];
    const clippedWarning = warningMessage.slice(0, 2e3);
    const msgId = `sup-warn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const insertMsgRes = await query(
      `INSERT INTO support_messages (
         id, user_id, user_name, user_email, user_avatar,
         sender_role, sender_id, sender_name, content,
         read_by_user, read_by_admin, created_at
       )
       VALUES ($1, $2, $3, $4, $5, 'admin', $6, 'Mod\xE9ration Outlys', $7, FALSE, TRUE, NOW())
       RETURNING id, user_id as "userId", user_name as "userName", user_email as "userEmail",
                 user_avatar as "userAvatar", sender_role as "senderRole",
                 sender_id as "senderId", sender_name as "senderName",
                 content, read_by_user as "readByUser", read_by_admin as "readByAdmin",
                 created_at as "createdAt"`,
      [
        msgId,
        targetUser.id,
        targetUser.name || "Utilisateur",
        targetUser.email || "",
        targetUser.avatar || "",
        adminUserId,
        clippedWarning
      ]
    );
    const createdMsg = insertMsgRes.rows[0];
    realtimeBroadcaster.broadcast({
      type: "support:message",
      userId: targetUser.id,
      data: createdMsg
    });
    const notifId = `notif-warn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const notifTitle = "Avertissement de mod\xE9ration Outlys";
    const notifPreview = clippedWarning.length > 150 ? `${clippedWarning.slice(0, 147)}...` : clippedWarning;
    const notifTimestamp = (/* @__PURE__ */ new Date()).toISOString();
    await query(
      `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read)
       VALUES ($1, $2, 'warning', $3, $4, NOW(), FALSE)`,
      [notifId, targetUser.id, notifTitle, notifPreview]
    ).catch((e) => console.error("Moderation warning notification insert warning:", e));
    realtimeBroadcaster.broadcast({
      type: "notification:created",
      userId: targetUser.id,
      data: {
        id: notifId,
        userId: targetUser.id,
        type: "warning",
        title: notifTitle,
        message: notifPreview,
        timestamp: notifTimestamp,
        read: false
      }
    });
    let emailSent = false;
    if (targetUser.email && targetUser.email.includes("@") && !targetUser.email.endsWith("@outlys.fr") && !targetUser.email.endsWith("@outly.app")) {
      const mailRes = await emailService.sendModerationWarning({
        toEmail: targetUser.email,
        userName: targetUser.name || void 0,
        warningMessage: clippedWarning
      }).catch(() => ({ success: false }));
      emailSent = Boolean(mailRes?.success);
    }
    await query(
      `UPDATE reports
       SET status = 'resolved',
           target_user_id = COALESCE(target_user_id, $1),
           action_taken = 'warned',
           action_at = NOW(),
           warning_message = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [targetUser.id, clippedWarning, id]
    );
    const updatedReport = await fetchFormattedAdminReportById(id);
    res.json({
      success: true,
      report: updatedReport,
      emailSent
    });
  } catch (err) {
    console.error("Error in POST /admin/reports/:id/warn:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/admin/reports/:id/delete-user", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const { id } = req.params;
    const repRes = await query(`SELECT * FROM reports WHERE id = $1 LIMIT 1`, [id]);
    if (repRes.rows.length === 0) {
      return res.status(404).json({ error: "Signalement introuvable." });
    }
    const rawReport = repRes.rows[0];
    const targetUserId = await resolveReportTargetUserId(rawReport);
    if (!targetUserId || targetUserId.startsWith("user-virt-")) {
      return res.status(400).json({ error: "Impossible d'identifier un compte membre \xE0 supprimer pour ce signalement." });
    }
    const userRes = await query(`SELECT id, name, handle, email FROM users WHERE id = $1 LIMIT 1`, [targetUserId]);
    if (userRes.rows.length === 0) {
      await query(
        `UPDATE reports
         SET status = 'resolved', action_taken = 'user_deleted', action_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [id]
      );
      const updatedReport2 = await fetchFormattedAdminReportById(id);
      return res.json({ success: true, report: updatedReport2, deletedUserId: targetUserId, emailSent: false });
    }
    const targetName = String(userRes.rows[0]?.name || "").trim();
    const targetHandle = String(userRes.rows[0]?.handle || "").trim();
    const targetEmail = String(userRes.rows[0]?.email || "").trim().toLowerCase();
    const allowedAdmins = getAdminEmailsList();
    if (targetEmail && allowedAdmins.includes(targetEmail)) {
      return res.status(403).json({ error: "Impossible de supprimer un compte administrateur." });
    }
    await query(`DELETE FROM notifications WHERE user_id = $1`, [targetUserId]);
    await query(`DELETE FROM event_rsvps WHERE user_id = $1`, [targetUserId]);
    await query(`DELETE FROM group_members WHERE user_id = $1`, [targetUserId]);
    await query(`DELETE FROM friends WHERE user_id = $1 OR friend_id = $1`, [targetUserId]);
    await query(`DELETE FROM logistics_tasks WHERE assigned_to_id = $1 OR created_by = $1`, [targetUserId]);
    await query(`DELETE FROM expenses WHERE paid_by_id = $1`, [targetUserId]);
    await query(`DELETE FROM chat_messages WHERE sender_id = $1`, [targetUserId]);
    await query(`DELETE FROM gallery_items WHERE uploader_id = $1`, [targetUserId]);
    await query(`DELETE FROM poll_options WHERE poll_id IN (SELECT id FROM polls WHERE created_by = $1)`, [targetUserId]);
    await query(`DELETE FROM polls WHERE created_by = $1`, [targetUserId]);
    await query(`DELETE FROM events WHERE organizer_id = $1`, [targetUserId]);
    await query(`DELETE FROM groups WHERE created_by = $1`, [targetUserId]);
    await query(`DELETE FROM support_messages WHERE user_id = $1`, [targetUserId]).catch(() => {
    });
    await query(`DELETE FROM user_blocks WHERE blocker_id = $1 OR blocked_id = $1`, [targetUserId]).catch(() => {
    });
    await query(`DELETE FROM users WHERE id = $1`, [targetUserId]);
    realtimeBroadcaster.broadcast({
      type: "user:deleted",
      userId: targetUserId,
      data: { userId: targetUserId }
    });
    let emailSent = false;
    if (targetEmail && targetEmail.includes("@") && !targetEmail.endsWith("@outlys.fr") && !targetEmail.endsWith("@outly.app")) {
      try {
        const mailRes = await emailService.sendAccountDeletedByModeration({
          toEmail: targetEmail,
          userName: targetName || void 0,
          userHandle: targetHandle || void 0
        });
        emailSent = Boolean(mailRes?.success);
      } catch (mailErr) {
        console.error("Erreur non bloquante lors de l'envoi de l'e-mail de suppression:", mailErr);
        emailSent = false;
      }
    }
    await query(
      `UPDATE reports
       SET status = 'resolved',
           target_user_id = COALESCE(target_user_id, $1),
           action_taken = 'user_deleted',
           action_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [targetUserId, id]
    );
    const updatedReport = await fetchFormattedAdminReportById(id);
    res.json({
      success: true,
      report: updatedReport,
      deletedUserId: targetUserId,
      emailSent
    });
  } catch (err) {
    console.error("Error in POST /admin/reports/:id/delete-user:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/support/messages", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const userId = String(req.query.userId || req.headers["x-user-id"] || "").trim();
    if (!userId || userId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    const result = await query(
      `SELECT id, user_id as "userId", user_name as "userName", user_email as "userEmail",
              user_avatar as "userAvatar", sender_role as "senderRole",
              sender_id as "senderId", sender_name as "senderName",
              content, read_by_user as "readByUser", read_by_admin as "readByAdmin",
              created_at as "createdAt"
       FROM support_messages
       WHERE user_id = $1
       ORDER BY created_at ASC`,
      [userId]
    );
    await query(
      `UPDATE support_messages
       SET read_by_user = TRUE
       WHERE user_id = $1 AND sender_role = 'admin' AND read_by_user = FALSE`,
      [userId]
    ).catch(() => {
    });
    res.json(result.rows);
  } catch (err) {
    console.error("Error in GET /support/messages:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/support/messages", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const { userId, content } = req.body;
    const cleanUserId = String(userId || "").trim();
    const cleanContent = String(content || "").trim();
    if (!cleanUserId || cleanUserId === "user-me") {
      return res.status(401).json({ error: "Session non authentifi\xE9e" });
    }
    if (!cleanContent) {
      return res.status(400).json({ error: "Veuillez \xE9crire un message avant de l\u2019envoyer." });
    }
    const uRes = await query(`SELECT name, handle, email, avatar FROM users WHERE id = $1 LIMIT 1`, [cleanUserId]);
    const user = uRes.rows[0] || { name: "Utilisateur", handle: "", email: "", avatar: "" };
    const msgId = `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const insertRes = await query(
      `INSERT INTO support_messages (
         id, user_id, user_name, user_email, user_avatar,
         sender_role, sender_id, sender_name, content,
         read_by_user, read_by_admin, created_at
       )
       VALUES ($1, $2, $3, $4, $5, 'user', $6, $7, $8, TRUE, FALSE, NOW())
       RETURNING id, user_id as "userId", user_name as "userName", user_email as "userEmail",
                 user_avatar as "userAvatar", sender_role as "senderRole",
                 sender_id as "senderId", sender_name as "senderName",
                 content, read_by_user as "readByUser", read_by_admin as "readByAdmin",
                 created_at as "createdAt"`,
      [
        msgId,
        cleanUserId,
        user.name || "Utilisateur",
        user.email || "",
        user.avatar || "",
        cleanUserId,
        user.name || "Utilisateur",
        cleanContent.slice(0, 2e3)
      ]
    );
    const createdMsg = insertRes.rows[0];
    realtimeBroadcaster.broadcast({
      type: "support:message",
      userId: cleanUserId,
      data: createdMsg
    });
    try {
      const adminEmails = getAdminEmailsList();
      if (adminEmails.length > 0) {
        const adminsRes = await query(
          `SELECT id FROM users
           WHERE COALESCE(is_deleted, false) = false
             AND LOWER(TRIM(email)) = ANY($1::text[])`,
          [adminEmails]
        );
        const senderLabel = user.handle && String(user.handle).trim() ? String(user.handle).trim().startsWith("@") ? String(user.handle).trim() : `@${String(user.handle).trim()}` : user.name || "un membre";
        const notifTitle = `Nouveau message support de ${senderLabel}`;
        const notifPreview = cleanContent.length > 140 ? `${cleanContent.slice(0, 137)}...` : cleanContent;
        const notifTimestamp = (/* @__PURE__ */ new Date()).toISOString();
        for (const adminRow of adminsRes.rows) {
          const adminId = String(adminRow.id || "").trim();
          if (!adminId || adminId === cleanUserId) continue;
          const notifId = `notif-sup-admin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          await query(
            `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read)
             VALUES ($1, $2, 'support_admin', $3, $4, NOW(), FALSE)`,
            [notifId, adminId, notifTitle, notifPreview]
          ).catch(() => {
          });
          realtimeBroadcaster.broadcast({
            type: "notification:created",
            userId: adminId,
            data: {
              id: notifId,
              userId: adminId,
              type: "support_admin",
              title: notifTitle,
              message: notifPreview,
              timestamp: notifTimestamp,
              read: false
            }
          });
          realtimeBroadcaster.broadcast({
            type: "support:message",
            userId: adminId,
            data: createdMsg
          });
        }
      }
    } catch (adminNotifErr) {
      console.error("Admin support notification warning:", adminNotifErr);
    }
    res.json(createdMsg);
  } catch (err) {
    console.error("Error in POST /support/messages:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/admin/support/conversations", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const result = await query(
      `SELECT sm.id, sm.user_id as "userId",
              COALESCE(NULLIF(TRIM(u.name), ''), NULLIF(TRIM(sm.user_name), ''), 'Utilisateur') as "userName",
              COALESCE(NULLIF(TRIM(u.email), ''), NULLIF(TRIM(sm.user_email), ''), '') as "userEmail",
              COALESCE(NULLIF(TRIM(u.avatar), ''), NULLIF(TRIM(sm.user_avatar), ''), '') as "userAvatar",
              sm.sender_role as "senderRole", sm.sender_id as "senderId", sm.sender_name as "senderName",
              sm.content, sm.read_by_user as "readByUser", sm.read_by_admin as "readByAdmin",
              sm.created_at as "createdAt"
       FROM support_messages sm
       LEFT JOIN users u ON sm.user_id = u.id
       ORDER BY sm.created_at ASC`
    );
    const byUser = /* @__PURE__ */ new Map();
    for (const row of result.rows) {
      let conv = byUser.get(row.userId);
      if (!conv) {
        conv = {
          userId: row.userId,
          userName: row.userName,
          userEmail: row.userEmail,
          userAvatar: row.userAvatar,
          unreadCount: 0,
          lastMessage: row.content,
          lastSenderRole: row.senderRole,
          lastMessageAt: row.createdAt,
          messages: []
        };
        byUser.set(row.userId, conv);
      }
      if (row.senderRole === "user" && !row.readByAdmin) {
        conv.unreadCount += 1;
      }
      conv.lastMessage = row.content;
      conv.lastSenderRole = row.senderRole;
      conv.lastMessageAt = row.createdAt;
      conv.messages.push(row);
    }
    const conversations = Array.from(byUser.values()).sort((a, b) => {
      if ((b.unreadCount > 0 ? 1 : 0) !== (a.unreadCount > 0 ? 1 : 0)) {
        return (b.unreadCount > 0 ? 1 : 0) - (a.unreadCount > 0 ? 1 : 0);
      }
      return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
    });
    res.json({
      success: true,
      conversations
    });
  } catch (err) {
    console.error("Error in GET /admin/support/conversations:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.put("/admin/support/conversations/:targetUserId/read", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const { targetUserId } = req.params;
    await query(
      `UPDATE support_messages
       SET read_by_admin = TRUE
       WHERE user_id = $1 AND sender_role = 'user' AND read_by_admin = FALSE`,
      [targetUserId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("Error in PUT /admin/support/conversations/:targetUserId/read:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.post("/admin/support/conversations/:targetUserId/reply", async (req, res) => {
  try {
    await ensureLot70BSchema();
    const auth = await verifyAdminRequest(req, res);
    if (!auth.ok) return;
    const { targetUserId } = req.params;
    const adminUserId = String(req.headers["x-user-id"] || req.query.userId || req.body?.userId || "admin").trim();
    const cleanContent = String(req.body?.content || "").trim();
    if (!cleanContent) {
      return res.status(400).json({ error: "Veuillez \xE9crire une r\xE9ponse." });
    }
    const targetRes = await query(`SELECT name, email, avatar FROM users WHERE id = $1 LIMIT 1`, [targetUserId]);
    const targetUser = targetRes.rows[0] || { name: "Utilisateur", email: "", avatar: "" };
    const msgId = `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const insertRes = await query(
      `INSERT INTO support_messages (
         id, user_id, user_name, user_email, user_avatar,
         sender_role, sender_id, sender_name, content,
         read_by_user, read_by_admin, created_at
       )
       VALUES ($1, $2, $3, $4, $5, 'admin', $6, '\xC9quipe Outlys', $7, FALSE, TRUE, NOW())
       RETURNING id, user_id as "userId", user_name as "userName", user_email as "userEmail",
                 user_avatar as "userAvatar", sender_role as "senderRole",
                 sender_id as "senderId", sender_name as "senderName",
                 content, read_by_user as "readByUser", read_by_admin as "readByAdmin",
                 created_at as "createdAt"`,
      [
        msgId,
        targetUserId,
        targetUser.name || "Utilisateur",
        targetUser.email || "",
        targetUser.avatar || "",
        adminUserId,
        cleanContent.slice(0, 2e3)
      ]
    );
    await query(
      `UPDATE support_messages
       SET read_by_admin = TRUE
       WHERE user_id = $1 AND sender_role = 'user' AND read_by_admin = FALSE`,
      [targetUserId]
    ).catch(() => {
    });
    const replyMsg = insertRes.rows[0];
    realtimeBroadcaster.broadcast({
      type: "support:message",
      userId: targetUserId,
      data: replyMsg
    });
    const notifId = `notif-sup-${Date.now()}`;
    const notifTitle = "R\xE9ponse de l'\xE9quipe Outlys";
    const notifMessage = cleanContent.length > 140 ? `${cleanContent.slice(0, 137)}...` : cleanContent;
    const notifTimestamp = (/* @__PURE__ */ new Date()).toISOString();
    await query(
      `INSERT INTO notifications (id, user_id, type, title, message, timestamp, read)
       VALUES ($1, $2, 'support', $3, $4, NOW(), FALSE)`,
      [notifId, targetUserId, notifTitle, notifMessage]
    ).catch((e) => console.error("Support notification insert warning:", e));
    realtimeBroadcaster.broadcast({
      type: "notification:created",
      userId: targetUserId,
      data: {
        id: notifId,
        userId: targetUserId,
        type: "support",
        title: notifTitle,
        message: notifMessage,
        timestamp: notifTimestamp,
        read: false
      }
    });
    res.json({
      success: true,
      message: replyMsg
    });
  } catch (err) {
    console.error("Error in POST /admin/support/conversations/:targetUserId/reply:", err);
    res.status(500).json({ error: err.message });
  }
});
apiRouter.get("/test-access/status", (req, res) => {
  const isTest = isServerTestEnvironment(req);
  if (!isTest) {
    return res.json({ required: false, authorized: true });
  }
  const providedToken = String(req.headers["x-test-access-token"] || req.query.token || "").trim();
  const authorized = isValidTestAccessToken(providedToken);
  return res.json({ required: true, authorized });
});
apiRouter.post("/test-access/verify", (req, res) => {
  const isTest = isServerTestEnvironment(req);
  if (!isTest) {
    return res.json({ success: true, required: false });
  }
  const candidatePassword = typeof req.body?.password === "string" ? req.body.password : "";
  if (!candidatePassword || !isValidTestAccessPassword(candidatePassword)) {
    return res.status(401).json({
      success: false,
      error: "Mot de passe d'acc\xE8s test incorrect."
    });
  }
  return res.json({
    success: true,
    token: computeTestAccessToken()
  });
});

// server/app.ts
dotenv4.config();
var app = express();
app.use(corsMiddleware);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), browsing-topics=()");
  next();
});
app.use((_req, res, next) => {
  const originalJson = res.json;
  res.json = function(body) {
    const sanitize = (val) => {
      if (val === null || val === void 0 || typeof val !== "object") return val;
      if (val instanceof Date) return isNaN(val.getTime()) ? null : val.toISOString();
      if (Buffer.isBuffer(val)) return val.toString("base64");
      if (Array.isArray(val)) return val.map(sanitize);
      const clean = {};
      for (const [k, v] of Object.entries(val)) {
        if (/^(password|password_hash|passwordHash|reset_password_token|verification_token|verificationToken)$/i.test(k)) {
          continue;
        }
        clean[k] = sanitize(v);
      }
      return clean;
    };
    return originalJson.call(this, sanitize(body));
  };
  next();
});
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.use((req, _res, next) => {
  if (req.url.startsWith("/api") || req.originalUrl?.startsWith("/api")) {
    console.log(`[API] ${req.method} ${req.originalUrl || req.url}`);
  }
  next();
});
app.use("/api", apiRouter);
var app_default = app;

// server/index.ts
import fs from "fs";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = process.env.PORT || 3e3;
var distPath = fs.existsSync(path.resolve(process.cwd(), "dist")) ? path.resolve(process.cwd(), "dist") : path.resolve(__dirname, "../dist");
app_default.use(express2.static(distPath));
app_default.get("*", (req, res, next) => {
  if (req.path.startsWith("/api")) {
    return next();
  }
  const indexPath = path.join(distPath, "index.html");
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.sendFile(path.resolve(process.cwd(), "index.html"));
  }
});
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  app_default.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`Server listening on port ${PORT}`);
  });
}
var index_default = app_default;
export {
  index_default as default
};
