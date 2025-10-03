#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const ICONIFY_API_BASE = "https://api.iconify.design";

interface IconifyCollection {
  prefix: string;
  name: string;
  total: number;
  author?: {
    name: string;
    url?: string;
  };
  license?: {
    title: string;
    spdx?: string;
    url?: string;
  };
  samples?: string[];
  height?: number | number[];
  category?: string;
  palette?: boolean;
}

interface IconifyCollections {
  [key: string]: IconifyCollection;
}

interface IconData {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
  rotate?: number;
  hFlip?: boolean;
  vFlip?: boolean;
}

const server = new Server(
  {
    name: "iconify-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Helper function to fetch from Iconify API
async function fetchIconify(endpoint: string): Promise<any> {
  const response = await fetch(`${ICONIFY_API_BASE}${endpoint}`);
  if (!response.ok) {
    throw new Error(`Iconify API error: ${response.statusText}`);
  }
  return response.json();
}

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_all_icon_sets",
        description:
          "Browse all available icon collections from Iconify (200+ icon sets with 200,000+ icons). Returns a list of all icon sets with their metadata including name, total icons, author, license, and sample icons.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "get_icon_set",
        description:
          "Retrieve detailed information about a specific icon set including all available icons in that set. Provide the icon set prefix (e.g., 'mdi', 'fa', 'bi').",
        inputSchema: {
          type: "object",
          properties: {
            prefix: {
              type: "string",
              description: "The icon set prefix (e.g., 'mdi', 'fa', 'bi', 'tabler')",
            },
          },
          required: ["prefix"],
        },
      },
      {
        name: "search_icons",
        description:
          "Search through Iconify's icon collection with flexible query parameters. Returns matching icons from all icon sets or a specific set.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search query (e.g., 'home', 'arrow', 'user')",
            },
            prefix: {
              type: "string",
              description: "Optional: limit search to specific icon set prefix",
            },
            limit: {
              type: "number",
              description: "Optional: maximum number of results (default: 64, max: 999)",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "get_icon_data",
        description:
          "Retrieve specific icon data with usage examples for popular frameworks (React, Vue, Svelte, etc.). Provide the full icon name in format 'prefix:icon-name' (e.g., 'mdi:home', 'fa:user').",
        inputSchema: {
          type: "object",
          properties: {
            icon: {
              type: "string",
              description: "Full icon name in format 'prefix:icon-name' (e.g., 'mdi:home', 'fa:user', 'bi:heart')",
            },
          },
          required: ["icon"],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    switch (name) {
      case "get_all_icon_sets": {
        const collections: IconifyCollections = await fetchIconify("/collections");

        const formattedCollections = Object.entries(collections).map(([prefix, info]) => ({
          prefix,
          name: info.name,
          total: info.total,
          author: info.author?.name,
          license: info.license?.title || info.license?.spdx,
          category: info.category,
          samples: info.samples,
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  total_sets: formattedCollections.length,
                  collections: formattedCollections,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "get_icon_set": {
        if (!args.prefix || typeof args.prefix !== "string") {
          throw new Error("prefix is required and must be a string");
        }

        const iconSet = await fetchIconify(`/collection?prefix=${args.prefix}`);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(iconSet, null, 2),
            },
          ],
        };
      }

      case "search_icons": {
        if (!args.query || typeof args.query !== "string") {
          throw new Error("query is required and must be a string");
        }

        let endpoint = `/search?query=${encodeURIComponent(args.query)}`;

        if (args.prefix && typeof args.prefix === "string") {
          endpoint += `&prefix=${args.prefix}`;
        }

        if (args.limit && typeof args.limit === "number") {
          endpoint += `&limit=${Math.min(args.limit, 999)}`;
        }

        const results = await fetchIconify(endpoint);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(results, null, 2),
            },
          ],
        };
      }

      case "get_icon_data": {
        if (!args.icon || typeof args.icon !== "string") {
          throw new Error("icon is required and must be a string in format 'prefix:icon-name'");
        }

        const [prefix, ...iconParts] = args.icon.split(":");
        const iconName = iconParts.join(":");

        if (!prefix || !iconName) {
          throw new Error("Invalid icon format. Use 'prefix:icon-name' (e.g., 'mdi:home')");
        }

        const iconData: IconData = await fetchIconify(`/${prefix}.json?icons=${iconName}`);

        // Generate SVG URL
        const svgUrl = `${ICONIFY_API_BASE}/${args.icon}.svg`;

        // Generate usage examples for popular frameworks
        const usageExamples = {
          svg_url: svgUrl,
          react: `import { Icon } from '@iconify/react';\n\n<Icon icon="${args.icon}" />`,
          vue: `<script setup>\nimport { Icon } from '@iconify/vue';\n</script>\n\n<template>\n  <Icon icon="${args.icon}" />\n</template>`,
          svelte: `<script>\n  import Icon from '@iconify/svelte';\n</script>\n\n<Icon icon="${args.icon}" />`,
          html: `<!-- Include Iconify -->\n<script src="https://code.iconify.design/3/3.1.0/iconify.min.js"></script>\n\n<!-- Use icon -->\n<span class="iconify" data-icon="${args.icon}"></span>`,
          css: `/* CSS as background */\n.icon {\n  background: url('${svgUrl}') no-repeat center / contain;\n  width: 24px;\n  height: 24px;\n}`,
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  icon: args.icon,
                  data: iconData,
                  usage: usageExamples,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Iconify MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
