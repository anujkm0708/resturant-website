import { emailTemplate } from "./template.js";
import fs from "node:fs";
const logo = fs.readFileSync(new URL("./sunrise.png", import.meta.url));
import nodemailer from "nodemailer";
const credentials = () => ({
  user: process.env.GMAIL_USER?.trim(),
  pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, ""),
});
export function configured() {
  const { user, pass } = credentials();
  return (
    !!user &&
    /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(user) &&
    pass?.length === 16
  );
}
function transport() {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: credentials(),
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
export function verifyMail() {
  return transport().verify();
}
export function describeError(err) {
  if (err.code === "EAUTH" || err.responseCode === 535)
    return "Gmail rejected sign-in. Check the sender and Google app password.";
  if (err.responseCode === 550 || err.code === "EENVELOPE")
    return "Gmail rejected the address or message. Check the recipient.";
  if (err.responseCode)
    return (
      "Gmail SMTP error " +
      Number(err.responseCode) +
      ". Check sending limits and account restrictions."
    );
  return "Gmail connection failed. Check the network and port 465. Check Sent before retrying.";
}
export async function notifyGuest(booking, status, site, key, id) {
  delete booking.mailError;
  if (!configured()) return "Not configured";
  try {
    const result = await transport().sendMail({
      from: { name: site.name, address: credentials().user },
      to: [booking.email],
      messageId: "<" + key + "@" + credentials().user.split("@")[1] + ">",
      ...emailTemplate(booking, status, site, id, credentials().user),
      attachments: [
        {
          filename: "sunrise.png",
          cid: "sunrise@tavola",
          content: logo,
          contentType: "image/png",
        },
      ],
    });
    if (result.accepted?.length) return "Accepted by Gmail";
    booking.mailError = "Gmail did not accept the recipient.";
  } catch (error) {
    booking.mailError = describeError(error);
  }
  return "Failed";
}
