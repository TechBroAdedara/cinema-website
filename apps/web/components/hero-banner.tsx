"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { MovieSummary } from "@/lib/types";

interface HeroBannerProps {
	movies: MovieSummary[];
}

export default function HeroBanner({ movies }: HeroBannerProps) {
	const [activeIndex, setActiveIndex] = useState(0);

	const movie = movies[activeIndex];

	useEffect(() => {
		if (movies.length <= 1) return;

		const interval = setInterval(() => {
			setActiveIndex((current) => (current + 1) % movies.length);
		}, 7000);

		return () => clearInterval(interval);
	}, [movies.length]);

	if (!movies.length) {
		return (
			<section
				className="
					items-center justify-center
					flex
					h-[85vh]
					text-white
					bg-neutral-950
				"
			>
				<p>Discover what's coming to Heritage Cinema.</p>
			</section>
		);
	}

	return (
		<section
			className="
				relative isolate items-end
				flex overflow-hidden
				h-[85vh] min-h-[550px] w-full
				text-white
				bg-neutral-950
			"
		>
			{/* Background Image */}
			<div
				key={movie.id}
				className="
					absolute inset-0 -z-10 fade-in duration-1000
					animate-in
				"
			>
				<Image
					src={movie.backdropUrl as string}
					alt={movie.title}
					fill
					priority
					sizes="100vw"
					className="
						object-cover object-center
					"
				/>
			</div>

			{/* Image overlays */}
			<div
				className="
					absolute inset-0 -z-10
					bg-gradient-to-r from-black/85 via-black/40 to-transparent
				"
			/>

			<div
				className="
					absolute inset-0 -z-10
					bg-gradient-to-t from-black/75 via-transparent to-black/10
				"
			/>

			{/* Movie Information */}
			<div
				className="
					w-full max-w-[1400px]
					mx-auto px-6 pb-24
					md:px-16
					lg:px-24
				"
			>
				<div
					className="
						max-w-2xl
					"
				>
					<span
						className="
							uppercase
							inline-block
							mb-5
							text-xs font-bold tracking-[0.25em] text-amber-400
						"
					>
						Featured Movie
					</span>

					<h1
						className="
							mb-5
							font-[family-name:var(--hc-font-display)] text-5xl font-semibold tracking-tight
							md:text-7xl
						"
					>
						{movie.title}
					</h1>

					<p
						className="
							max-w-xl
							mb-8
							text-sm leading-7 text-white/75
							md:text-base
						"
					>
						{movie.synopsis}
					</p>

					<div
						className="
							items-center gap-4
							flex
						"
					>
						<a
							href={`/movies/${movie.slug}`}
							className="
								transition hover:bg-amber-300
								px-7 py-3
								font-semibold text-black
								bg-amber-400
								rounded-md
							"
						>
							Explore Movie
						</a>

						<button
							onClick={() =>
								setActiveIndex((current) => (current + 1) % movies.length)
							}
							className="
								transition hover:bg-white/10
								px-7 py-3
								font-semibold
								rounded-md border border-white/40
							"
						>
							Next Movie
						</button>
					</div>
				</div>

				{/* Slide Indicators */}
				<div
					className="
						items-center gap-2
						flex
						mt-12
					"
				>
					{movies.map((item, index) => (
						<button
							key={item.id}
							onClick={() => setActiveIndex(index)}
							aria-label={`Show ${item.title}`}
							aria-current={activeIndex === index ? "true" : undefined}
							className={`
								duration-300
								h-1
								rounded-full
								transition-all
								${
								activeIndex === index
								? "w-12 bg-amber-400"
								: "w-5 bg-white/40 hover:bg-white/70"
								}
							`}
						/>
					))}
				</div>
			</div>
		</section>
	);
}
