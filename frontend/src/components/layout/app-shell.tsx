'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ChevronRight, History, LayoutDashboard, MailCheck, Menu, Moon, Plus, Search, Sun, X } from 'lucide-react';

const navigation = [
	{ name: 'Overview', href: '/', icon: LayoutDashboard },
	{ name: 'New prospect', href: '/prospects/new', icon: Plus },
	{ name: 'Execution history', href: '/history', icon: History },
	{ name: 'Human email review', href: '/review', icon: MailCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const [menuOpen, setMenuOpen] = useState(false);

	useEffect(() => {
		const saved = window.localStorage.getItem('zamp-theme');
		const enabled = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
		document.documentElement.classList.toggle('dark', enabled);
		document.documentElement.classList.toggle('light', !enabled);
	}, []);

	function toggleTheme() {
		const enabled = !document.documentElement.classList.contains('dark');
		document.documentElement.classList.toggle('dark', enabled);
		document.documentElement.classList.toggle('light', !enabled);
		window.localStorage.setItem('zamp-theme', enabled ? 'dark' : 'light');
	}

	return (
		<div className="min-h-screen bg-[#f5f6f8] text-[#17181c]">
			<aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-[#e7e8ec] bg-[#fcfcfd] transition-transform lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
				<div className="flex h-[72px] items-center justify-between px-5">
					<Link href="/" className="flex items-center gap-3" aria-label="Zamp Prospect Intelligence home">
						<div className="grid h-9 w-9 grid-cols-2 gap-[3px] rounded-xl bg-[#17181c] p-[7px] shadow-sm">
							<span className="rounded-[2px] bg-white" />
							<span className="rounded-[2px] bg-[#a4adff]" />
							<span className="rounded-[2px] bg-[#a4adff]" />
							<span className="rounded-[2px] bg-white" />
						</div>
						<div>
							<p className="text-[13px] font-semibold leading-4">Prospect</p>
							<p className="text-[13px] font-semibold leading-4 text-[#737781]">Intelligence</p>
						</div>
					</Link>
					<button type="button" className="rounded-lg p-2 text-[#737781] lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close navigation">
						<X size={18} />
					</button>
				</div>

				<nav className="px-3 pt-4" aria-label="Primary navigation">
					<p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a9da6]">Workspace</p>
					{navigation.map((item) => {
						const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
						const Icon = item.icon;
						return (
							<Link
								key={item.name}
								href={item.href}
								onClick={() => setMenuOpen(false)}
								className={`mb-1 flex h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition ${active ? 'bg-[#eceefe] text-[#4052d6]' : 'text-[#686b74] hover:bg-[#f2f3f5] hover:text-[#17181c]'}`}
							>
								<Icon size={17} strokeWidth={1.8} />
								{item.name}
							</Link>
						);
					})}
				</nav>

				<div className="mt-auto border-t border-[#eceef1] p-4">
					<div className="flex items-center gap-3 rounded-xl px-2 py-2">
						<div className="grid h-9 w-9 place-items-center rounded-full bg-[#e7e9ff] text-xs font-semibold text-[#4052d6]">AS</div>
						<div className="min-w-0 flex-1">
							<p className="truncate text-[13px] font-semibold">Alex Smith</p>
							<p className="truncate text-[11px] text-[#9699a2]">Solutions associate</p>
						</div>
						<ChevronRight size={15} className="text-[#adafb6]" />
					</div>
				</div>
			</aside>

			{menuOpen && <button className="fixed inset-0 z-30 bg-black/20 lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close navigation overlay" />}

			<div className="lg:pl-[248px]">
				<header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#e7e8ec] bg-[#fcfcfd]/95 px-5 backdrop-blur md:px-8">
					<div className="flex items-center gap-3">
						<button type="button" className="rounded-lg border border-[#e3e5e9] bg-white p-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
							<Menu size={18} />
						</button>
						<div className="hidden items-center gap-2 text-sm text-[#9699a2] sm:flex">
							<span>Workspace</span>
							<ChevronRight size={13} />
							<span className="font-medium text-[#303238]">{pathname === '/prospects/new' ? 'New prospect' : pathname === '/history' ? 'Execution history' : pathname === '/review' ? 'Human email review' : 'Overview'}</span>
						</div>
					</div>
					<div className="flex items-center gap-2">
						<button type="button" className="grid h-9 w-9 place-items-center rounded-lg border border-[#e3e5e9] bg-white text-[#737781] transition hover:text-[#17181c]" aria-label="Search">
							<Search size={16} />
						</button>
						<button type="button" className="relative grid h-9 w-9 place-items-center rounded-lg border border-[#e3e5e9] bg-white text-[#737781] transition hover:text-[#17181c]" aria-label="Notifications">
							<Bell size={16} />
							<span className="absolute right-[7px] top-[7px] h-1.5 w-1.5 rounded-full border border-white bg-[#6674de]" />
						</button>
						<button
							type="button"
							className="grid h-9 w-9 place-items-center rounded-lg border border-[#e3e5e9] bg-white text-[#737781] transition hover:text-[#17181c]"
							aria-label="Toggle theme"
							onClick={toggleTheme}
						>
							<Sun size={16} className="theme-sun" />
							<Moon size={16} className="theme-moon" />
						</button>
					</div>
				</header>
				<main className="mx-auto max-w-[1440px] px-5 py-7 md:px-8 md:py-9">{children}</main>
			</div>
		</div>
	);
}
