import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 80, 90],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/cidades/:location',
        destination: '/ortopedista-especialista-em-coluna/:location',
        permanent: true,
      },
      {
        source: '/cidades',
        destination: '/ortopedista-especialista-em-coluna/belo-horizonte',
        permanent: true,
      },
      {
        source: '/cirurgia-minimamente-invasiva',
        destination: '/procedimentos/cirurgia-minimamente-invasiva-de-coluna',
        permanent: true,
      },
      {
        source: '/procedimentos/cirurgia-minimamente-invasiva',
        destination: '/procedimentos/cirurgia-minimamente-invasiva-de-coluna',
        permanent: true,
      },
      {
        source: '/procedimentos/infiltracoes-e-bloqueios-da-coluna',
        destination: '/procedimentos/infiltracoes-e-bloqueios',
        permanent: true,
      },
      {
        source: '/tratamento-de-escoliose',
        destination: '/procedimentos/tratamento-de-escoliose',
        permanent: true,
      },
      {
        source: '/procedimentos/tratamento-escoliose',
        destination: '/procedimentos/tratamento-de-escoliose',
        permanent: true,
      },
      {
        source: '/endocopia-de-coluna',
        destination: '/procedimentos/endoscopia-de-coluna',
        permanent: true,
      },
      {
        source: '/blog/hernia-de-disco-sintomas-causas-e-tratamento',
        destination: '/blog/hernia-de-disco-sintomas-quando-procurar-ajuda',
        permanent: true,
      },
      {
        source: '/blog/hernia-de-disco-precisa-de-cirurgia-mitos-e-verdades',
        destination: '/blog/hernia-de-disco-sintomas-quando-procurar-ajuda',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
