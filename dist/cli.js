#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from './config.js';
import { ShopifyClient } from './shopify.js';
import { AnalyticsService } from './analytics.js';
import { createServer } from './server.js';
import { AppError, safeError } from './errors.js';
async function main() {
    const args = process.argv.slice(2);
    if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
        console.log('Usage: dsh-shopify [serve|doctor] [--env-file /absolute/path/.env]\nDefault: serve over MCP stdio. Configuration: project .env or inherited SHOPIFY_* environment variables.');
        return;
    }
    let command = 'serve';
    let hasCommand = false;
    let envPath = fileURLToPath(new URL('../.env', import.meta.url));
    let explicitEnv = false;
    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        if (arg === '--env-file' && !explicitEnv && args[index + 1] && !args[index + 1].startsWith('--')) {
            envPath = args[++index];
            explicitEnv = true;
        }
        else if ((arg === 'serve' || arg === 'doctor') && !hasCommand) {
            command = arg;
            hasCommand = true;
        }
        else
            throw new AppError('USAGE_ERROR', '命令参数无效。运行 --help 查看用法。');
    }
    if (explicitEnv || existsSync(envPath)) {
        try {
            loadEnvFile(envPath);
        }
        catch {
            throw new AppError('CONFIG_ERROR', '无法读取指定的本地环境文件。');
        }
    }
    const config = loadConfig();
    const service = new AnalyticsService(new ShopifyClient(config), config);
    if (command === 'doctor') {
        const status = await service.status();
        console.log(JSON.stringify(status, null, 2));
        if (!status.reports.available)
            process.exitCode = 1;
        return;
    }
    const server = createServer(service);
    await server.connect(new StdioServerTransport());
}
main().catch((error) => {
    console.error(JSON.stringify({ error: safeError(error) }));
    process.exitCode = 1;
});
//# sourceMappingURL=cli.js.map