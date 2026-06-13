import { motion } from 'motion/react';
import type { PortfolioProject } from '../data/portfolio';

interface PortfolioCardProps {
  project: PortfolioProject;
}

export default function PortfolioCard({ project }: PortfolioCardProps) {
  const previewSrc = project.image && !project.image.startsWith('{')
    ? project.image
    : `https://image.thum.io/get/width/1200/crop/800/${encodeURIComponent(project.website)}`;

  return (
    <motion.article
      whileHover={{ y: -6, scale: 1.01 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="group overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-2xl h-full"
    >
      <a
        href={project.website}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block overflow-hidden"
      >
        <img
          src={previewSrc}
          alt={`${project.name} preview`}
          className="h-72 w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          width={800}
          height={512}
        />
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-slate-950/60 to-transparent p-4 text-white">
          <span className="inline-flex rounded-full bg-orange-500/90 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.25em]">{project.industry}</span>
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/0 text-white opacity-0 transition duration-300 group-hover:bg-slate-950/40 group-hover:opacity-100">
          <span className="rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em]">
            View Website
          </span>
        </div>
      </a>
      <div className="p-6 flex h-full flex-col gap-4">
        <div>
          <h3 className="text-xl font-display font-bold text-slate-950 mb-2">{project.name}</h3>
          <p className="text-sm leading-relaxed text-slate-600">{project.description}</p>
          <a
            href={project.website}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm font-bold uppercase tracking-[0.2em] text-blue-950 hover:underline"
          >
            View Website
          </a>
        </div>
        <a
          href={project.website}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex w-full cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-slate-950 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] text-white transition-all hover:border-slate-900 hover:bg-blue-900"
        >
          View Website
        </a>
      </div>
    </motion.article>
  );
}
