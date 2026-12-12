/**
 * sync-dev-to-prod.ts
 *
 * Sincroniza o dataset "development" para "production".
 * Faz upload apenas dos assets de mídia ausentes em production (com remapeamento de _ref)
 * e copia todos os documentos publicados em ordem de dependência usando createOrReplace (idempotente).
 *
 * Uso:
 *   npm run sync:prod
 */

import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { createClient } from "next-sanity";
import * as path from "path";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2026-05-25";
const writeToken = process.env.SANITY_API_WRITE_TOKEN;

if (!projectId || !writeToken) {
    console.error("❌ Variáveis de ambiente ausentes: NEXT_PUBLIC_SANITY_PROJECT_ID ou SANITY_API_WRITE_TOKEN");
    process.exit(1);
}

// Cliente de leitura — dataset development
const devClient = createClient({
    projectId,
    dataset: "development",
    apiVersion,
    useCdn: false,
    token: writeToken,
});

// Cliente de escrita — dataset production
const prodWriteClient = createClient({
    projectId,
    dataset: "production",
    apiVersion,
    useCdn: false,
    token: writeToken,
});

// Tipos de sistema do Sanity que não devem ser migrados
const SKIP_TYPES = ["system.group", "system.retention"];
const BATCH_SIZE = 50;
const ASSET_CONCURRENCY = 5;

function stripSystemMeta(doc: Record<string, any>) {
    const { _rev, _system, ...rest } = doc;
    void _rev;
    void _system;
    return rest;
}

function remapRefs(value: any, refMap: Map<string, string>): any {
    if (Array.isArray(value)) {
        return value.map((item) => remapRefs(item, refMap));
    }
    if (value && typeof value === "object") {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(value)) {
            if (k === "_ref" && typeof v === "string" && refMap.has(v)) {
                out[k] = refMap.get(v);
            } else {
                out[k] = remapRefs(v, refMap);
            }
        }
        return out;
    }
    return value;
}

async function commitInBatches(label: string, docs: any[]) {
    if (docs.length === 0) return { processed: 0, errors: 0 };

    console.log(`🚀 [${label}] Enviando ${docs.length} documento(s) para production...`);
    let processed = 0;
    let errors = 0;

    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
        const batch = docs.slice(i, i + BATCH_SIZE);
        const transaction = prodWriteClient.transaction();

        for (const doc of batch) {
            transaction.createOrReplace(doc);
        }

        try {
            await transaction.commit();
            processed += batch.length;
            const percent = Math.round((processed / docs.length) * 100);
            const bar = "█".repeat(Math.floor(percent / 5)).padEnd(20);
            console.log(`   [${bar}] ${percent}% (${processed}/${docs.length})`);
        } catch (err: any) {
            errors++;
            console.error(`\n   ⚠️  Erro em [${label}] lote ${Math.floor(i / BATCH_SIZE) + 1}: ${err.message}`);
        }
    }

    return { processed, errors };
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  🔄  Sync: development → production");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("📥 Lendo documentos publicados do dataset development...");
    const allDocs = await devClient.fetch<any[]>(
        `*[!(_id in path("drafts.**")) && !(_id in path("_.**")) && !(_type in $skipTypes)]`,
        { skipTypes: SKIP_TYPES }
    );

    if (allDocs.length === 0) {
        console.log("⚠️  Nenhum documento encontrado em development. Abortando.");
        return;
    }

    const byType = allDocs.reduce<Record<string, number>>((acc, doc) => {
        acc[doc._type] = (acc[doc._type] || 0) + 1;
        return acc;
    }, {});

    console.log(`\n📊 ${allDocs.length} documentos encontrados em development:\n`);
    Object.entries(byType)
        .sort(([, a], [, b]) => b - a)
        .forEach(([type, count]) => {
            const bar = "█".repeat(Math.min(count, 20));
            console.log(`   ${type.padEnd(30)} ${bar} ${count}`);
        });

    const assetDocs = allDocs.filter((d) =>
        d._type === "sanity.imageAsset" || d._type === "sanity.fileAsset"
    );

    // Ordem de dependência:
    // 1) Documentos-folha referenciados por posts e seções (author, category, plan, testimonial, procedure, locationPage)
    // 2) Posts (referenciam author, category e outros posts via relatedPosts)
    // 3) Seções e demais documentos (referenciam posts, procedures, plans, testimonials)
    const leafTypes = new Set(["author", "category", "plan", "testimonial", "procedure", "locationPage"]);
    const leafDocsRaw = allDocs.filter((d) => leafTypes.has(d._type));
    const postDocsRaw = allDocs.filter((d) => d._type === "post");
    const sectionDocsRaw = allDocs.filter(
        (d) =>
            !assetDocs.includes(d) &&
            !leafDocsRaw.includes(d) &&
            !postDocsRaw.includes(d)
    );

    // 1. Verificar assets já existentes em production e subir apenas os ausentes
    const existingProdAssetIds = new Set(
        await prodWriteClient.fetch<string[]>(
            `*[_type in ["sanity.imageAsset", "sanity.fileAsset"]]._id`
        )
    );
    const missingAssets = assetDocs.filter((a) => !existingProdAssetIds.has(a._id));
    const refMap = new Map<string, string>();

    if (missingAssets.length > 0) {
        console.log(`\n📎 Enviando ${missingAssets.length} asset(s) de mídia ausente(s) para production...`);
        let uploaded = 0;

        for (let i = 0; i < missingAssets.length; i += ASSET_CONCURRENCY) {
            const chunk = missingAssets.slice(i, i + ASSET_CONCURRENCY);
            await Promise.all(
                chunk.map(async (assetDoc) => {
                    if (!assetDoc.url) return;
                    const res = await fetch(assetDoc.url);
                    if (!res.ok) {
                        throw new Error(`Falha ao baixar asset ${assetDoc._id} (HTTP ${res.status})`);
                    }
                    const buffer = Buffer.from(await res.arrayBuffer());
                    const kind = assetDoc._type === "sanity.fileAsset" ? "file" : "image";
                    const uploadedAsset = await prodWriteClient.assets.upload(kind, buffer, {
                        filename: assetDoc.originalFilename || path.basename(assetDoc.url),
                        contentType: assetDoc.mimeType,
                    });
                    if (uploadedAsset._id !== assetDoc._id) {
                        refMap.set(assetDoc._id, uploadedAsset._id);
                    }
                    uploaded++;
                })
            );
            const percent = Math.round((uploaded / missingAssets.length) * 100);
            const bar = "█".repeat(Math.floor(percent / 5)).padEnd(20);
            console.log(`   [${bar}] ${percent}% (${uploaded}/${missingAssets.length} assets)`);
        }
        console.log("✅ Upload de assets concluído.\n");
    } else {
        console.log("\n✅ Todos os assets de mídia já existem em production.\n");
    }

    const prepare = (docs: any[]) =>
        docs.map((doc) => {
            const clean = stripSystemMeta(doc);
            return refMap.size > 0 ? remapRefs(clean, refMap) : clean;
        });

    const phase1 = await commitInBatches("1/3 Folhas (author, category, plan, etc.)", prepare(leafDocsRaw));
    const phase2 = await commitInBatches("2/3 Artigos (post)", prepare(postDocsRaw));
    const phase3 = await commitInBatches("3/3 Seções e Configurações", prepare(sectionDocsRaw));

    const totalProcessed = phase1.processed + phase2.processed + phase3.processed;
    const totalErrors = phase1.errors + phase2.errors + phase3.errors;

    console.log("\n");

    if (totalErrors === 0) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("  ✅  Sincronização concluída com sucesso!");
        console.log(`      ${missingAssets.length} asset(s) enviado(s) + ${totalProcessed} documento(s) sincronizado(s) de development para production.`);
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    } else {
        console.log(`⚠️  Concluído com ${totalErrors} erro(s). Verifique os logs acima.`);
        process.exit(1);
    }
}

main().catch((err) => {
    console.error("\n❌ Erro fatal:", err.message);
    process.exit(1);
});
