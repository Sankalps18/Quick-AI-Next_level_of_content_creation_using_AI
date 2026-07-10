import OpenAI from "openai";
import { clerkClient } from "@clerk/express";
import { sql } from "../configs/db.js";
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";

const AI = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

export const generateArticle = async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "GEMINI_API_KEY is missing in server environment variables.",
      });
    }

    const { userId } = req.auth();
    const { prompt, length } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (plan !== "premium" && free_usage >= 10) {
      return res.json({
        success: false,
        message: "Limit reached. Upgrade to continue.",
      });
    }

    const response = await AI.chat.completions.create({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: length,
    });

    const content = response.choices[0].message.content;

    await sql` INSERT INTO creations (user_id, prompt, content, type) 
    VALUES (${userId}, ${prompt}, ${content}, 'article') `;

    if (plan !== "premium") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }

    res.json({ success: true, content });
  } catch (error) {
    console.log(error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message,
      status: error.status,
      code: error.code,
    });
  }
};

export const generateBlogTitle = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { prompt } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (plan !== "premium" && free_usage >= 10) {
      return res.json({
        succes: false,
        message: "Limit reached. Upgrade to continue.",
      });
    }

    const response = await AI.chat.completions.create({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 100,
    });

    const content = response.choices[0].message.content;


    await sql` INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${content}, 'blog-title') `;

    if (plan !== "premium") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }

    res.json({ success: true, content });
  } catch (error) {
    console.log(error.message);
    res.json({ success: false, message: error.message });
  }
};


export const generateImage = async (req, res) => {
  try {
    if (!process.env.CLIPDROP_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "CLIPDROP_API_KEY is missing in server environment variables.",
      });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return res.status(500).json({
        success: false,
        message: "Cloudinary environment variables are missing.",
      });
    }

    const { userId } = req.auth();
    const { prompt, publish } = req.body;
    const plan = req.plan;

    if (plan !== "premium") {
      return res.json({
        success: false,
        message: "This feature is only available for premium subscriptions",
      });
    }

    const formData = new FormData();
    formData.append("prompt", prompt);

    let data;
    try {
      const response = await axios.post(
        "https://clipdrop-api.co/text-to-image/v1",
        formData,
        {
          headers: { "x-api-key": process.env.CLIPDROP_API_KEY },
          responseType: "arraybuffer",
        }
      );
      data = response.data;
    } catch (error) {
      const status = error.response?.status || 500;
      const responseData = error.response?.data;
      const details = Buffer.isBuffer(responseData)
        ? responseData.toString("utf8")
        : responseData?.error || responseData?.message;

      return res.status(status).json({
        success: false,
        provider: "clipdrop",
        status,
        message:
          status === 403
            ? "Clipdrop rejected the request. Check CLIPDROP_API_KEY, account access, or available credits."
            : error.message,
        details,
      });
    }

    const base64Image = `data:image/png;base64,${Buffer.from(
      data,
      "binary"
    ).toString("base64")}`;

    let secure_url;
    try {
      const uploadResult = await cloudinary.uploader.upload(base64Image, {
        folder: "quick-ai",
        overwrite: false,
        resource_type: "image",
      });
      secure_url = uploadResult.secure_url;
    } catch (error) {
      return res.status(error.http_code || 500).json({
        success: false,
        provider: "cloudinary",
        status: error.http_code || 500,
        message:
          error.http_code === 403
            ? "Cloudinary authenticated successfully, but this account/key is forbidden from uploading images. Check upload permissions, account status, or create a new API key in Cloudinary."
            : error.message,
        details: error.message,
      });
    }

    await sql` INSERT INTO creations (user_id, prompt, content, type, publish) VALUES (${userId}, ${prompt}, ${secure_url}, 'image', ${
      publish ?? false
    }) `;

    res.json({ success: true, content: secure_url });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
      status: 500,
    });
  }
};

