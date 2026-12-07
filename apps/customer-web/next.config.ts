import type { NextConfig } from "next";

const mediaHosts = (process.env.MEDIA_HOSTS ?? "localhost")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  transpilePackages: ["@deliup/ui", "@deliup/contracts", "@deliup/utils"],
  images: {
    remotePatterns: mediaHosts.flatMap((hostname) => [
      { protocol: "https", hostname },
      { protocol: "http", hostname },
    ]),
  },
};

export default nextConfig;
