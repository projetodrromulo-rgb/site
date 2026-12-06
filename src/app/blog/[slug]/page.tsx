import { client, projectId } from "@/lib/sanity";
import { Metadata } from "next";
import PostDetailPageClient from "./PostDetailPageClient";
import JsonLdHead from "@/components/seo/JsonLdHead";
import { processPostData } from "./utils/process-post";
import { getFooterContent } from "@/components/sections/footer/data/get-content";
import { notFound } from "next/navigation";
import { getEndOfTodayBrazil, isPostPublished } from "@/lib/blog-utils";
import { AUTHOR_GROQ_FIELDS, getDefaultAuthor, resolveAuthorProfile } from "@/lib/author";
import { CATEGORY_GROQ_FIELD } from "@/lib/category";

// ISR: A página do post é gerada em background e cacheada por 1 hora (3600s).
// Isso fornece tempo de carregamento instantâneo e excelente indexabilidade para SEO.
export const revalidate = 3600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await client.fetch(
      `*[_type == "post" && slug.current == $slug][0] {
        title,
        excerpt,
        "excerptPlain": pt::text(excerpt),
        "image": {
          "url": coalesce(image.asset->url, ""),
          "alt": coalesce(image.alt, "")
        },
        publishedAt,
        updatedAt,
        medicalReviewedAt,
        _createdAt,
        _updatedAt,
        "authorRef": author-> ${AUTHOR_GROQ_FIELDS},
        ${CATEGORY_GROQ_FIELD},
        seo {
          metaTitle,
          metaDescription,
          canonicalUrl,
          noIndex,
          ogTitle,
          ogDescription,
          "ogImage": coalesce(ogImage.asset->url, ""),
          authorName,
          sectionCategory,
          keywords,
          reviewerName
        }
      }`,
      { slug }
    );
    if (!post) return {};

    const endOfToday = getEndOfTodayBrazil();
    if (!isPostPublished(post.publishedAt || post._createdAt, endOfToday)) {
      return {};
    }

    const rawTitle = post.seo?.metaTitle || post.title;
    const pageTitle = rawTitle.includes("|") ? rawTitle : `${rawTitle}`;

    // SEO description strictly from Sanity Meta Description
    const metaDesc = post.seo?.metaDescription || "";
    const canonicalUrl = post.seo?.canonicalUrl || `https://www.drromulocoluna.com.br/blog/${slug}`;
    const isNoIndex = post.seo?.noIndex ?? false;

    const ogTitle = post.seo?.ogTitle || pageTitle;
    const ogDesc = post.seo?.ogDescription || metaDesc;

    // Extrai URL em string (evita passar objeto { url, alt } para openGraph/twitter metadata)
    const imageUrl = (typeof post.image === "object" ? post.image?.url : post.image) || "";
    const imageAlt = (typeof post.image === "object" ? post.image?.alt : "") || post.title || "";
    const ogImageUrl = (typeof post.seo?.ogImage === "string" && post.seo.ogImage.length > 0)
      ? post.seo.ogImage
      : imageUrl;

    // publishedAt (ISO datetime) tem prioridade; fallback para _createdAt
    const publishedTime = post.publishedAt || post._createdAt;
    const modifiedTime = post.updatedAt || publishedTime;
    const resolvedMetaAuthor = post.authorRef ? resolveAuthorProfile(post.authorRef) : await getDefaultAuthor();
    const authorName = post.seo?.authorName || resolvedMetaAuthor.name;
    const sectionCategory = post.seo?.sectionCategory || post.category || "Saúde da Coluna";
    const keywordsArray = post.seo?.keywords ? post.seo.keywords.split(',').map((k: string) => k.trim()).filter(Boolean) : [];

    return {
      title: pageTitle,
      description: metaDesc,
      keywords: keywordsArray.length > 0 ? keywordsArray : undefined,
      robots: {
        index: !isNoIndex,
        follow: !isNoIndex,
      },
      alternates: {
        canonical: canonicalUrl,
      },
      other: {
        "citation_author": authorName,
        "citation_title": post.title,
        "citation_publication_date": (publishedTime || "").substring(0, 10).replace(/-/g, "/"),
        "citation_language": "pt-BR",
      },
      openGraph: {
        type: "article",
        title: ogTitle,
        description: ogDesc,
        url: canonicalUrl,
        images: ogImageUrl ? [{ url: ogImageUrl, alt: imageAlt }] : [],
        publishedTime,
        modifiedTime,
        authors: [authorName],
        section: sectionCategory,
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description: ogDesc,
        images: ogImageUrl ? [ogImageUrl] : [],
      },
    };
  } catch (error) {
    console.error("Error generating metadata for post from Sanity:", error);
    return {};
  }
}

export default async function PostDetailPage({ params }: PageProps) {
  const { slug } = await params;

  if (!projectId || projectId === "placeholder") {
    notFound();
  }

  try {
    // 1. Definição das queries
    const postQuery = `*[_type == "post" && slug.current == $slug][0] {
      title,
      "slug": slug.current,
      publishedAt,
      updatedAt,
      medicalReviewedAt,
      _createdAt,
      _updatedAt,
      readTime,
      ${CATEGORY_GROQ_FIELD},
      excerpt,
      "excerptPlain": pt::text(excerpt),
      "image": {
        "url": coalesce(image.asset->url, ""),
        "alt": coalesce(image.alt, "")
      },
      content,
      "authorRef": author-> ${AUTHOR_GROQ_FIELDS},
      authorRole,
      ctaTitle,
      ctaDescription,
      faq[] {
        question,
        answer
      },
      references,
      disclaimer,
      seo {
        metaTitle,
        metaDescription,
        authorName,
        sectionCategory,
        keywords,
        reviewerName,
        about {
          type,
          name,
          procedureType
        }
      },
      "manualRelated": relatedPosts[]-> {
        title,
        "slug": slug.current,
        publishedAt,
        _createdAt,
        readTime,
        ${CATEGORY_GROQ_FIELD},
        "excerpt": coalesce(pt::text(excerpt), excerpt),
        "image": {
          "url": coalesce(image.asset->url, ""),
          "alt": coalesce(image.alt, "")
        }
      },
      "candidateRelated": *[_type == "post" && slug.current != $slug] | order(coalesce(publishedAt, _createdAt) desc) {
        title,
        "slug": slug.current,
        publishedAt,
        _createdAt,
        readTime,
        ${CATEGORY_GROQ_FIELD},
        "excerpt": coalesce(pt::text(excerpt), excerpt),
        "image": {
          "url": coalesce(image.asset->url, ""),
          "alt": coalesce(image.alt, "")
        }
      }
    }`;

    const logoQuery = `*[_type == "footer"][0].logo {
      "src": coalesce(asset->url, ""),
      "alt": coalesce(alt, "")
    }`;

    // 2. Busca paralela de todos os dados necessários no servidor
    const [post, logoData, footerContent, defaultAuthor] = await Promise.all([
      client.fetch(postQuery, { slug }),
      client.fetch(logoQuery),
      getFooterContent(),
      getDefaultAuthor(),
    ]);

    if (!post) {
      notFound();
    }

    const endOfToday = getEndOfTodayBrazil();
    if (!isPostPublished(post.publishedAt || post._createdAt, endOfToday)) {
      notFound();
    }

    // Seleciona exatamente até 3 artigos publicados para a seção "Leia Também":
    // 1) Artigos curados manualmente no Sanity (relatedPosts)
    // 2) Artigos publicados da mesma categoria (com normalização para evitar variações)
    // 3) Fallback com os artigos publicados mais recentes
    const normalizeCategory = (value?: string) =>
      (value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+(de|da|do|dos|das)\s+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    const currentCategoryNorm = normalizeCategory(post.category);
    const manualList = Array.isArray(post.manualRelated) ? post.manualRelated : [];
    const candidateList = Array.isArray(post.candidateRelated) ? post.candidateRelated : [];

    const isEligibleRelated = (item: any) =>
      Boolean(item?.slug && item.slug !== slug && item?.title) &&
      isPostPublished(item.publishedAt || item._createdAt, endOfToday);

    const eligibleManual = manualList.filter(isEligibleRelated);
    const eligibleCandidates = candidateList.filter(isEligibleRelated);

    const sameCategoryCandidates = currentCategoryNorm
      ? eligibleCandidates.filter((item: any) => {
          const itemCatNorm = normalizeCategory(item.category);
          return (
            itemCatNorm === currentCategoryNorm ||
            itemCatNorm.includes(currentCategoryNorm) ||
            currentCategoryNorm.includes(itemCatNorm)
          );
        })
      : [];

    const mergedRelated: any[] = [];
    const seenSlugs = new Set<string>([slug]);

    for (const group of [eligibleManual, sameCategoryCandidates, eligibleCandidates]) {
      for (const item of group) {
        if (mergedRelated.length >= 3) break;
        if (!seenSlugs.has(item.slug)) {
          seenSlugs.add(item.slug);
          mergedRelated.push(item);
        }
      }
      if (mergedRelated.length >= 3) break;
    }

    post.related = mergedRelated;

    // 3. Processamento de dados no servidor
    const authorProfile = post.authorRef ? resolveAuthorProfile(post.authorRef) : defaultAuthor;
    const processedData = processPostData(post, logoData, footerContent, authorProfile);

    const siteUrl = "https://www.drromulocoluna.com.br";
    const postUrl = `${siteUrl}/blog/${slug}`;

    const sectionCat = post.seo?.sectionCategory || post.category || "Saúde da Coluna";
    const categorySlug = sectionCat.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const authorNameClean = post.seo?.authorName || authorProfile.name;

    // Schema 1: BreadcrumbList para indexação hierárquica
    const breadcrumbJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": siteUrl
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Blog",
          "item": `${siteUrl}/blog`
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": post.title,
          "item": postUrl
        }
      ]
    };

    // Schema 2: MedicalWebPage otimizado para GEO / IA (ChatGPT, Gemini, Perplexity)
    const rawReferencesList = Array.isArray(post.references) ? post.references : [];

    // Extrai texto puro e URLs de links de cada bloco Portable Text (ou string legada)
    const referencesList = rawReferencesList.map((ref: any) => {
      if (typeof ref === "string") {
        return { name: ref, url: null };
      }
      // Portable Text block: extrai texto e possível href do primeiro link encontrado
      const children = ref?.children || [];
      const plainText = children.map((c: any) => c.text || "").join("");
      let linkHref: string | null = null;
      for (const child of children) {
        if (child.marks?.length > 0) {
          // Anotações de link são objetos no array marks do bloco
        }
      }
      // Verifica markDefs para links
      const markDefs: any[] = ref?.markDefs || [];
      const linkDef = markDefs.find((md: any) => md._type === "link");
      if (linkDef?.href) linkHref = linkDef.href;

      return { name: plainText, url: linkHref };
    }).filter((r: any) => r.name.trim() !== "");

    // Audience and About definitions for JSON‑LD
    const audience = {
      "@type": "PeopleAudience",
      "suggestedMinAge": 18
    };

    const aboutType = post.seo?.about?.type?.trim();
    const aboutName = post.seo?.about?.name?.trim();
    const aboutProcedureType = post.seo?.about?.procedureType?.trim();

    const about = aboutType && aboutName
      ? {
          "@type": aboutType,
          "name": aboutName,
          ...(aboutType === "MedicalProcedure" && aboutProcedureType
            ? { "procedureType": aboutProcedureType }
            : {}),
        }
      : null;

    const physicianAuthor = {
      "@type": "Physician",
      "name": authorNameClean,
      "jobTitle": authorProfile.role,
      "medicalSpecialty": "Orthopedic",
      "identifier": authorProfile.credentials,
      "sameAs": [siteUrl],
      "url": `${siteUrl}/sobre`,
      "knowsAbout": [
        "Bloqueio da coluna",
        "Rizotomia por radiofrequência",
        "Cirurgia de coluna"
      ]
    };

    const reviewerNameClean = post.seo?.reviewerName || authorNameClean;
    const physicianReviewer = {
      "@type": "Physician",
      "name": reviewerNameClean,
      "jobTitle": authorProfile.role,
      "medicalSpecialty": "Orthopedic",
      "identifier": post.authorRole || authorProfile.credentials,
      "sameAs": [siteUrl]
    };

    const fallbackExcerpt = (post.excerptPlain || "")
      .replace(/[\r\n]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
    const finalDescription = (post.seo?.metaDescription || "").trim() || fallbackExcerpt;

    const postImageUrl = (typeof post.image === "object" ? post.image?.url : post.image) || "";

    const medicalWebPageJsonLd = {
      "@context": "https://schema.org",
      "@type": ["MedicalWebPage", "Article"],
      "url": postUrl,
      "headline": post.title,
      "description": finalDescription,
      "mainEntityOfPage": postUrl,
      "image": postImageUrl ? [postImageUrl] : [],
      "inLanguage": "pt-BR",
      "author": physicianAuthor,
      // reviewedBy só aparece quando houver revisão médica registrada (medicalReviewedAt preenchido no CMS)
      ...(post.medicalReviewedAt && {
        "reviewedBy": physicianReviewer,
        "lastReviewed": new Date(`${post.medicalReviewedAt}T00:00:00-03:00`).toISOString(),
      }),
      "publisher": {
        "@type": "Organization",
        "name": "Dr. Rômulo Oliveira - Cirurgia de Coluna",
        "url": siteUrl
      },
      "datePublished": post.publishedAt
        ? new Date(post.publishedAt).toISOString()
        : (post._createdAt ? new Date(post._createdAt).toISOString() : new Date().toISOString()),
      "dateModified": post.updatedAt
        ? new Date(post.updatedAt).toISOString()
        : (post.publishedAt ? new Date(post.publishedAt).toISOString() : (post._createdAt ? new Date(post._createdAt).toISOString() : new Date().toISOString())),
      "speakable": {
        "@type": "SpeakableSpecification",
        "cssSelector": ["h1", "#faq", "#referencias"]
      },
      "citation": referencesList.map((ref: { name: string; url: string | null }) => ({
        "@type": "MedicalScholarlyArticle",
        "name": ref.name,
        ...(ref.url && { "url": ref.url })
      })),
      "audience": audience,
      ...(about && { "about": about }),
    };

    // Schema 3: FAQPage para extração direta de Perguntas e Respostas por IAs
    const displayFaqs = processedData.faqItems || [];
    const faqJsonLd = displayFaqs.length > 0 ? {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": displayFaqs.map((item: any) => {
        let answerText = item.answerText || "";
        if (item.answerHTML) {
          answerText = item.answerHTML.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
        } else if (item.answerBlocks) {
          answerText = item.answerBlocks.map((b: any) => b.children?.map((c: any) => c.text).join("") || "").join(" ");
        }
        return {
          "@type": "Question",
          "name": item.question,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": answerText
          }
        };
      })
    } : null;

    return (
      <>
        <JsonLdHead id="blog-breadcrumb-jsonld" schema={breadcrumbJsonLd} />
        <JsonLdHead id="blog-medicalwebpage-jsonld" schema={medicalWebPageJsonLd} />
        {faqJsonLd && <JsonLdHead id="blog-faq-jsonld" schema={faqJsonLd} />}
        <PostDetailPageClient initialData={processedData} />
      </>
    );
  } catch (error) {
    console.error("Error loading post page data on server:", error);
    notFound();
  }
}
