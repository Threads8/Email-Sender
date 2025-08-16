const express = require("express");
const nodemailer = require("nodemailer");
const cluster = require("cluster");
const os = require("os");
const fs = require("fs").promises;
const path = require("path");
const cors = require("cors");
require("dotenv").config();

const numCPUs = os.cpus().length;


const YOUR_WEBSITE_URL = "https://www.zomato.com/india";

if (cluster.isPrimary) {
  console.log(`Primary ${process.pid} is running`);

  
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on("exit", (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died. Forking another one...`);
    cluster.fork();
  });
} else {
  const app = express();
  const PORT = process.env.PORT || 3000;
  const corsOptions = {
  origin: '*',
};
  app.use(cors(corsOptions));
  app.use(express.json());
  app.use(express.static("public")); 


  const transporter = nodemailer.createTransport({
    service: "gmail", 
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS, 
    },
  });

  app.post("/send-emails", async (req, res) => {
    const { emails } = req.body;
    console.log("EMAILS ",emails)
    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return res
        .status(400)
        .json({ message: "Invalid or empty email list provided." });
    }

    console.log(
      `Worker ${process.pid} received a request to send ${emails.length} emails.`
    );

    try {
      let htmlTemplate = await fs.readFile(
        path.join(__dirname, "/public/email-template.html"),
        "utf-8"
      );
      
      htmlTemplate = htmlTemplate.replace(/{{WEBSITE_URL}}/g, YOUR_WEBSITE_URL);

      const emailPromises = emails.map((email) => {
        const mailOptions = {
          from: `"RAHUL(FlavorFetch)" <${process.env.EMAIL_USER}>`,
          to: email,
          subject: "A Special Invitation Just For You! 🎉",
          html: htmlTemplate,
        };
        return transporter.sendMail(mailOptions);
      });

      
      await Promise.all(emailPromises);

      res
        .status(200)
        .json({
          message: `Successfully sent emails to ${emails.length} users.`,
        });
    } catch (error) {
      console.error("Error sending emails:", error);
      res.status(500).json({ message: "Failed to send emails." });
    }
  });

  app.listen(PORT, () => {
    console.log(
      `Worker ${process.pid} started. Server listening on http://localhost:${PORT}`
    );
  });
}
