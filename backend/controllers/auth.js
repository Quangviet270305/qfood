import speakeasy from "speakeasy";
import qrcode from "qrcode";
import { getUserByEmail, updateUser2FA } from "../models/UserModel.js";

// Generate 2FA Secret and QR Code
export const generate2FA = (req, res) => {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ message: "Email is required" });
    }

    const secret = speakeasy.generateSecret({
        name: `RestaurantApp (${email})`
    });

    qrcode.toDataURL(secret.otpauth_url, (err, data_url) => {
        if (err) {
            return res.status(500).json({ message: "Error generating QR code" });
        }
        res.json({
            secret: secret.base32,
            qrCodeUrl: data_url
        });
    });
};

// Enable 2FA after verifying token
export const enable2FA = (req, res) => {
    const { email, token, secret } = req.body;

    if (!email || !token || !secret) {
        return res.status(400).json({ message: "Email, token, and secret are required" });
    }

    const verified = speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: token
    });

    if (verified) {
        updateUser2FA(email, secret, 1, (err, results) => {
            if (err) {
                return res.status(500).json({ message: "Database error" });
            }
            res.json({ success: true, message: "2FA Enabled Successfully" });
        });
    } else {
        res.status(400).json({ success: false, message: "Invalid 2FA Token" });
    }
};

// Verify 2FA token during login
export const verify2FA = (req, res) => {
    const { email, token } = req.body;

    if (!email || !token) {
        return res.status(400).json({ message: "Email and token are required" });
    }

    getUserByEmail(email, (err, user) => {
        if (err || !user) {
            return res.status(400).json({ message: "User not found" });
        }

        if (user.user_2fa_enabled !== 1) {
            return res.status(400).json({ message: "2FA is not enabled for this user" });
        }

        const verified = speakeasy.totp.verify({
            secret: user.user_2fa_secret,
            encoding: 'base32',
            token: token
        });

        if (verified) {
            res.json({ success: true, user: user });
        } else {
            res.status(400).json({ success: false, message: "Invalid 2FA Token" });
        }
    });
};
