import { configured, verifyMail, describeError } from "./mail.js";
if (!configured()) {
  console.error(
    "Set GMAIL_USER and the 16-character GMAIL_APP_PASSWORD in .env.",
  );
  process.exitCode = 1;
} else {
  try {
    await verifyMail();
    console.log("Gmail SMTP sign-in succeeded. No email was sent.");
  } catch (error) {
    console.error(describeError(error));
    process.exitCode = 1;
  }
}
if(process.argv.includes("--save")&&!process.exitCode){
 const fs=await import("node:fs")
 const user=process.env.GMAIL_USER.trim()
 const password=process.env.GMAIL_APP_PASSWORD.replace(/\s/g,"")
 if(!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+$/.test(user)||!/^[A-Za-z0-9]{16}$/.test(password))throw Error("Unexpected Gmail credential format.")
 const old=fs.existsSync(".env")?fs.readFileSync(".env","utf8"):""
 const keep=old.split(/\r?\n/).filter(line=>!/^\s*(GMAIL_USER|GMAIL_APP_PASSWORD|MAIL_FROM|RESEND_API_KEY)\s*=|^# Retired provider settings/.test(line)).join("\n").trim()
 const temp=".env."+process.pid+".tmp"
 fs.writeFileSync(temp,keep+"\nGMAIL_USER="+user+"\nGMAIL_APP_PASSWORD="+password+"\n",{flag:"wx",mode:0o600})
 fs.renameSync(temp,".env")
 console.log("Saved Gmail settings in .env. Restart your server.")
}
