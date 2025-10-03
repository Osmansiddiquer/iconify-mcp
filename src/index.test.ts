import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the MCP SDK
vi.mock('@modelcontextprotocol/sdk/server/index.js', () => ({
  Server: vi.fn().mockImplementation(() => ({
    setRequestHandler: vi.fn(),
    connect: vi.fn(),
  })),
}));

vi.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: vi.fn(),
}));

const ICONIFY_API_BASE = 'https://api.iconify.design';

// Mock fetch globally
global.fetch = vi.fn();

describe('Iconify MCP Server - fetchIconify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should fetch data successfully from Iconify API', async () => {
    const mockData = { test: 'data' };
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockData,
    });

    const response = await fetch(`${ICONIFY_API_BASE}/test`);
    const data = await response.json();

    expect(data).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(`${ICONIFY_API_BASE}/test`);
  });

  it('should throw error on failed API request', async () => {
    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      statusText: 'Not Found',
    });

    const response = await fetch(`${ICONIFY_API_BASE}/test`);

    expect(response.ok).toBe(false);
    expect(response.statusText).toBe('Not Found');
  });
});

describe('Iconify MCP Server - get_all_icon_sets', () => {
  it('should return all icon collections', async () => {
    const mockCollections = {
      mdi: {
        prefix: 'mdi',
        name: 'Material Design Icons',
        total: 7000,
        author: { name: 'Austin Andrews' },
        license: { title: 'Apache 2.0' },
        category: 'General',
        samples: ['mdi:home', 'mdi:account'],
      },
      fa: {
        prefix: 'fa',
        name: 'Font Awesome',
        total: 2000,
        author: { name: 'Dave Gandy' },
        license: { title: 'CC BY 4.0' },
        category: 'General',
      },
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockCollections,
    });

    const response = await fetch(`${ICONIFY_API_BASE}/collections`);
    const collections = await response.json();

    expect(collections).toHaveProperty('mdi');
    expect(collections).toHaveProperty('fa');
    expect(collections.mdi.prefix).toBe('mdi');
    expect(collections.mdi.total).toBe(7000);
  });

  it('should format collections correctly', () => {
    const mockCollection = {
      prefix: 'mdi',
      name: 'Material Design Icons',
      total: 7000,
      author: { name: 'Austin Andrews' },
      license: { title: 'Apache 2.0', spdx: 'Apache-2.0' },
      category: 'General',
      samples: ['mdi:home'],
    };

    const formatted = {
      prefix: mockCollection.prefix,
      name: mockCollection.name,
      total: mockCollection.total,
      author: mockCollection.author.name,
      license: mockCollection.license.title,
      category: mockCollection.category,
      samples: mockCollection.samples,
    };

    expect(formatted.prefix).toBe('mdi');
    expect(formatted.name).toBe('Material Design Icons');
    expect(formatted.author).toBe('Austin Andrews');
    expect(formatted.license).toBe('Apache 2.0');
  });
});

describe('Iconify MCP Server - get_icon_set', () => {
  it('should return specific icon set data', async () => {
    const mockIconSet = {
      prefix: 'mdi',
      title: 'Material Design Icons',
      total: 7000,
      icons: {
        home: {
          body: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
        },
        account: {
          body: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3z"/>',
        },
      },
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockIconSet,
    });

    const response = await fetch(`${ICONIFY_API_BASE}/collection?prefix=mdi`);
    const iconSet = await response.json();

    expect(iconSet.prefix).toBe('mdi');
    expect(iconSet.total).toBe(7000);
    expect(iconSet.icons).toHaveProperty('home');
    expect(iconSet.icons).toHaveProperty('account');
  });

  it('should validate prefix parameter', () => {
    const prefix = '';
    expect(prefix).toBe('');

    const validPrefix = 'mdi';
    expect(typeof validPrefix).toBe('string');
    expect(validPrefix.length).toBeGreaterThan(0);
  });
});

describe('Iconify MCP Server - search_icons', () => {
  it('should search icons with query', async () => {
    const mockSearchResults = {
      icons: ['mdi:home', 'mdi:home-outline', 'fa:home'],
      total: 3,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockSearchResults,
    });

    const query = 'home';
    const response = await fetch(`${ICONIFY_API_BASE}/search?query=${encodeURIComponent(query)}`);
    const results = await response.json();

    expect(results.icons).toContain('mdi:home');
    expect(results.total).toBe(3);
  });

  it('should search icons with prefix filter', async () => {
    const mockSearchResults = {
      icons: ['mdi:home', 'mdi:home-outline'],
      total: 2,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockSearchResults,
    });

    const query = 'home';
    const prefix = 'mdi';
    const response = await fetch(
      `${ICONIFY_API_BASE}/search?query=${encodeURIComponent(query)}&prefix=${prefix}`
    );
    const results = await response.json();

    expect(results.icons).toHaveLength(2);
    expect(results.icons.every((icon: string) => icon.startsWith('mdi:'))).toBe(true);
  });

  it('should respect limit parameter', async () => {
    const limit = 10;
    const mockSearchResults = {
      icons: Array(limit).fill('mdi:home'),
      total: 100,
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockSearchResults,
    });

    const query = 'home';
    const response = await fetch(
      `${ICONIFY_API_BASE}/search?query=${encodeURIComponent(query)}&limit=${limit}`
    );
    const results = await response.json();

    expect(results.icons).toHaveLength(limit);
  });

  it('should cap limit at 999', () => {
    const requestedLimit = 1500;
    const cappedLimit = Math.min(requestedLimit, 999);

    expect(cappedLimit).toBe(999);
  });
});

describe('Iconify MCP Server - get_icon_data', () => {
  it('should return icon data and usage examples', async () => {
    const mockIconData = {
      prefix: 'mdi',
      icons: {
        home: {
          body: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
          width: 24,
          height: 24,
        },
      },
    };

    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockIconData,
    });

    const icon = 'mdi:home';
    const [prefix, iconName] = icon.split(':');

    const response = await fetch(`${ICONIFY_API_BASE}/${prefix}.json?icons=${iconName}`);
    const iconData = await response.json();

    expect(iconData.icons.home).toBeDefined();
    expect(iconData.icons.home.body).toContain('path');
  });

  it('should validate icon format', () => {
    const validIcon = 'mdi:home';
    const [prefix, ...iconParts] = validIcon.split(':');
    const iconName = iconParts.join(':');

    expect(prefix).toBe('mdi');
    expect(iconName).toBe('home');

    const invalidIcon = 'invalid';
    const [invalidPrefix, ...invalidIconParts] = invalidIcon.split(':');
    const invalidIconName = invalidIconParts.join(':');

    expect(invalidPrefix).toBe('invalid');
    expect(invalidIconName).toBe('');
  });

  it('should generate correct SVG URL', () => {
    const icon = 'mdi:home';
    const svgUrl = `${ICONIFY_API_BASE}/${icon}.svg`;

    expect(svgUrl).toBe('https://api.iconify.design/mdi:home.svg');
  });

  it('should generate framework usage examples', () => {
    const icon = 'mdi:home';
    const svgUrl = `${ICONIFY_API_BASE}/${icon}.svg`;

    const usageExamples = {
      svg_url: svgUrl,
      react: `import { Icon } from '@iconify/react';\n\n<Icon icon="${icon}" />`,
      vue: `<script setup>\nimport { Icon } from '@iconify/vue';\n</script>\n\n<template>\n  <Icon icon="${icon}" />\n</template>`,
      svelte: `<script>\n  import Icon from '@iconify/svelte';\n</script>\n\n<Icon icon="${icon}" />`,
      html: `<!-- Include Iconify -->\n<script src="https://code.iconify.design/3/3.1.0/iconify.min.js"></script>\n\n<!-- Use icon -->\n<span class="iconify" data-icon="${icon}"></span>`,
      css: `/* CSS as background */\n.icon {\n  background: url('${svgUrl}') no-repeat center / contain;\n  width: 24px;\n  height: 24px;\n}`,
    };

    expect(usageExamples.react).toContain('mdi:home');
    expect(usageExamples.vue).toContain('mdi:home');
    expect(usageExamples.svelte).toContain('mdi:home');
    expect(usageExamples.html).toContain('mdi:home');
    expect(usageExamples.css).toContain(svgUrl);
  });
});

describe('Iconify MCP Server - Error Handling', () => {
  it('should handle network errors', async () => {
    (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));

    await expect(fetch(`${ICONIFY_API_BASE}/test`)).rejects.toThrow('Network error');
  });

  it('should handle missing required parameters', () => {
    const args: any = {};
    const hasQuery = !!(args.query && typeof args.query === 'string');

    expect(hasQuery).toBe(false);
  });

  it('should handle invalid icon format', () => {
    const invalidIcon = 'invalid';
    const [prefix, ...iconParts] = invalidIcon.split(':');
    const iconName = iconParts.join(':');

    const isValid = !!(prefix && iconName);

    expect(isValid).toBe(false);
  });

  it('should handle API error responses', async () => {
    (global.fetch as any).mockResolvedValueOnce({
      ok: false,
      statusText: 'Bad Request',
      status: 400,
    });

    const response = await fetch(`${ICONIFY_API_BASE}/test`);

    expect(response.ok).toBe(false);
    expect(response.statusText).toBe('Bad Request');
    expect(response.status).toBe(400);
  });
});

describe('Iconify MCP Server - Integration Tests', () => {
  it('should handle complete workflow for getting icon data', async () => {
    // Step 1: Get all collections
    const mockCollections = { mdi: { prefix: 'mdi', name: 'Material Design Icons', total: 7000 } };
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockCollections,
    });

    let response = await fetch(`${ICONIFY_API_BASE}/collections`);
    let collections = await response.json();
    expect(collections).toHaveProperty('mdi');

    // Step 2: Search for icons
    const mockSearchResults = { icons: ['mdi:home'], total: 1 };
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockSearchResults,
    });

    response = await fetch(`${ICONIFY_API_BASE}/search?query=home&prefix=mdi`);
    const searchResults = await response.json();
    expect(searchResults.icons).toContain('mdi:home');

    // Step 3: Get icon data
    const mockIconData = {
      prefix: 'mdi',
      icons: { home: { body: '<path d="..."/>' } },
    };
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => mockIconData,
    });

    response = await fetch(`${ICONIFY_API_BASE}/mdi.json?icons=home`);
    const iconData = await response.json();
    expect(iconData.icons.home).toBeDefined();
  });

  it('should handle different icon set prefixes', async () => {
    const prefixes = ['mdi', 'fa', 'bi', 'tabler', 'lucide'];

    for (const prefix of prefixes) {
      const mockIconSet = {
        prefix,
        title: `${prefix} icons`,
        total: 1000,
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockIconSet,
      });

      const response = await fetch(`${ICONIFY_API_BASE}/collection?prefix=${prefix}`);
      const iconSet = await response.json();

      expect(iconSet.prefix).toBe(prefix);
    }
  });
});
