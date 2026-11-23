const nodemailer = require("nodemailer");

const readEmailConfig = () => {
    const password = process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS;
    if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !password) {
        return null;
    }

    const port = Number(process.env.EMAIL_PORT) || 587;
    return {
        host: process.env.EMAIL_HOST,
        port,
        secure: process.env.EMAIL_SECURE === "true" || port === 465,
        auth: {
            user: process.env.EMAIL_USER,
            pass: password,
        },
        pool: true,
        maxConnections: 3,
        maxMessages: 50,
        connectionTimeout: 10000,
        greetingTimeout: 8000,
        socketTimeout: 20000,
        tls: {
            minVersion: "TLSv1.2",
        },
    };
};

let cachedTransporter = null;
let cachedSignature = "";
let warnedMissingConfig = false;

const getTransporter = () => {
    const config = readEmailConfig();
    if (!config) return null;

    const signature = `${config.host}:${config.port}:${config.secure}:${config.auth.user}`;
    if (cachedTransporter && cachedSignature === signature) {
        return cachedTransporter;
    }

    cachedTransporter = nodemailer.createTransport(config);
    cachedSignature = signature;
    return cachedTransporter;
};

const sendEmail = async ({ to, subject, text, html }) => {
    try {
        const transporter = getTransporter();

        if (!transporter) {
            if (!warnedMissingConfig) {
                warnedMissingConfig = true;
                console.log("Email service is not configured. Set EMAIL_HOST, EMAIL_USER and EMAIL_PASSWORD to enable email delivery.");
            }
            return {
                success: false,
                message: "Email service is not configured."
            };
        }

        const info = await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to,
            subject,
            text,
            html
        });

        return {
            success: true,
            messageId: info.messageId
        };

    } catch (error) {
        console.error("Email error:", error.message);

        return {
            success: false,
            message: error.message
        };
    }
};

module.exports = {
    sendEmail
};
