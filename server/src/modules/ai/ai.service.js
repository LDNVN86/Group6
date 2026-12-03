import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { GUEST_DAILY_CHAT_LIMIT, getVietnamQuotaDate, } from '../../middleware/guestQuota.middleware.js';
import { calculateBmi } from '../nutrition/nutrition.service.js';
const MEDICAL_DISCLAIMER = 'Disclaimer: This nutrition information is for educational purposes only and does not replace professional medical or dietary advice.';
const DEFAULT_MODEL = 'gemini-2.0-flash';
async function callGeminiIfConfigured(systemPrompt, userMessage) {
    if (!env.GEMINI_API_KEY) {
        return null;
    }
    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                system_instruction: {
                    parts: [{ text: systemPrompt }],
                },
                contents: [
                    {
                        role: 'user',
                        parts: [{ text: userMessage }],
                    },
                ],
            }),
        });
        if (!response.ok) {
            return null;
        }
        const data = (await response.json());
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        return text || null;
    }
    catch {
        return null;
    }
}
export async function chatWithNutritionAi(input, userId) {
    let allergyNames = [];
    let bmiContext = '';
    if (userId) {
        const [profile, allergies] = await Promise.all([
            prisma.healthProfile.findUnique({ where: { user_id: userId } }),
            prisma.userAllergy.findMany({
                where: { user_id: userId },
                include: { ingredient: { select: { name: true } } },
            }),
        ]);
        allergyNames = allergies.map((a) => a.ingredient.name);
        if (profile?.height && profile?.weight) {
            const { bmi, category } = calculateBmi(profile.height, profile.weight);
            bmiContext = `User BMI is ${bmi} (${category}), height ${profile.height}cm, weight ${profile.weight}kg, goal: ${profile.health_goal ?? 'general wellness'}.`;
        }
    }
    // Look up ingredient substitution hints from DB if relevant
    const alternatives = await prisma.ingredientAlternative.findMany({
        where: {
            OR: [
                { original: { contains: input.message.slice(0, 40), mode: 'insensitive' } },
                { keywords: { contains: input.message.slice(0, 40), mode: 'insensitive' } },
            ],
        },
        take: 3,
    });
    const systemPrompt = [
        'You are a helpful vegetarian and vegan nutrition assistant.',
        bmiContext,
        allergyNames.length > 0
            ? `CRITICAL: The user is allergic to: ${allergyNames.join(', ')}. Never recommend these ingredients.`
            : '',
        'Keep answers concise, practical, and friendly.',
    ]
        .filter(Boolean)
        .join(' ');
    const llmReply = await callGeminiIfConfigured(systemPrompt, input.message);
    let reply = llmReply;
    if (!reply) {
        // Deterministic fallback when GEMINI_API_KEY is not set
        const lower = input.message.toLowerCase();
        if (lower.includes('bmi')) {
            reply = bmiContext
                ? `Based on your profile: ${bmiContext} A balanced plant-based diet with adequate protein (tofu, lentils, chickpeas), whole grains, and leafy greens supports a healthy BMI.`
                : 'BMI (Body Mass Index) = weight (kg) / height (m)^2. Normal range is 18.5 - 24.9. Save your height and weight in your Health Profile for personalized guidance!';
        }
        else if (alternatives.length > 0) {
            const alt = alternatives[0];
            reply = `For substituting ${alt.original} (${alt.role}): ${alt.description}`;
        }
        else {
            reply =
                'Great vegetarian nutrition question! Focus on combining plant proteins (tofu, tempeh, beans, lentils), colorful vegetables, healthy fats (nuts, seeds, avocado), and vitamin B12 supplementation if strictly vegan.';
        }
        if (allergyNames.length > 0) {
            reply += ` (Note: Recommendations exclude your declared allergies: ${allergyNames.join(', ')}.)`;
        }
    }
    const responsePayload = {
        reply,
        disclaimer: MEDICAL_DISCLAIMER,
        respectedAllergies: allergyNames,
        suggestedAlternatives: alternatives,
    };
    // Persist AI generation log for authenticated members
    if (userId) {
        await prisma.aiGeneration.create({
            data: {
                userId,
                type: 'CHAT',
                status: 'COMPLETED',
                modelName: llmReply ? DEFAULT_MODEL : 'fallback-nutrition-v1',
                requestPayload: { message: input.message },
                promptMessages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: input.message },
                ],
                responsePayload,
                completedAt: new Date(),
            },
        });
    }
    return responsePayload;
}
export async function getChatHistory(userId) {
    return prisma.aiGeneration.findMany({
        where: { userId, type: 'CHAT' },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
            id: true,
            modelName: true,
            requestPayload: true,
            responsePayload: true,
            status: true,
            createdAt: true,
        },
    });
}
export async function getQuotaStatus(userId, guestId) {
    if (userId) {
        return { unlimited: true, role: 'MEMBER' };
    }
    const quotaDate = getVietnamQuotaDate();
    const record = await prisma.guestQuota.findUnique({
        where: { guestId_quotaDate: { guestId, quotaDate } },
    });
    const used = record?.usedCount ?? 0;
    return {
        unlimited: false,
        role: 'GUEST',
        guestId,
        limit: GUEST_DAILY_CHAT_LIMIT,
        used,
        remaining: Math.max(0, GUEST_DAILY_CHAT_LIMIT - used),
    };
}
