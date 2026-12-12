import type { APIRoute } from "astro";

export const prerender = false;

const BUSINESS_ID = import.meta.env.INSTAGRAM_BUSINESS_ID;
const TOKEN = import.meta.env.INSTAGRAM_ACCESS_TOKEN;
const FIELDS = "media_type,media_url,thumbnail_url,permalink";
const LIMIT = 6;

// Cache the response so we're not hammering the Graph API on every page view
let cache: { data: any; expires: number } | null = null;
const CACHE_MINUTES = 30;

export const GET: APIRoute = async () => {
    if (!BUSINESS_ID || !TOKEN) {
        return new Response(
            JSON.stringify({ error: "Instagram credentials not configured" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
        );
    }

    // Serve from cache if still fresh
    if (cache && cache.expires > Date.now()) {
        return new Response(JSON.stringify(cache.data), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }

    try {
        const url = `https://graph.facebook.com/v19.0/${BUSINESS_ID}/media?fields=${FIELDS}&access_token=${TOKEN}&limit=${LIMIT}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Instagram API error: ${response.status}`);
        }

        const json = await response.json();

        // Strip it back to only what the front end needs
        const posts = (json?.data || [])
            .map((post: any) => ({
                image:
                    post.media_type === "VIDEO"
                        ? post.thumbnail_url
                        : post.media_url,
                permalink: post.permalink,
            }))
            .filter((post: any) => post.image);

        const payload = { posts };

        cache = {
            data: payload,
            expires: Date.now() + CACHE_MINUTES * 60 * 1000,
        };

        return new Response(JSON.stringify(payload), {
            status: 200,
            headers: {
                "Content-Type": "application/json",
                "Cache-Control": "public, max-age=1800",
            },
        });
    } catch (error) {
        console.error("Instagram feed error:", error);
        return new Response(JSON.stringify({ posts: [], error: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
        });
    }
};
