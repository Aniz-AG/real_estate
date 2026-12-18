import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Layout from '@/components/Layout';
import SeoHead from '@/components/SeoHead';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Mail, Phone, MapPin, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function Agents() {
    const [agents, setAgents] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAgents();
    }, []);

    const fetchAgents = async () => {
        try {
            const { data } = await axios.get('/api/property/agents');
            setAgents(data.agents);
        } catch (error) {
            toast.error('Failed to load agents');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <SeoHead title="Agents" description="Real estate agents listing properties on VSK Estates." />
            <section className="border-b border-line bg-paper">
                <div className="container pb-10 pt-10 sm:pb-14 sm:pt-16">
                    <p className="eyebrow">Agents</p>
                    <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.5rem,6vw,4.75rem)] font-light leading-[0.95] tracking-display text-ink">
                        The people behind <span className="text-terracotta-600">the listings.</span>
                    </h1>
                </div>
            </section>

            <section className="bg-paper py-10 sm:py-14">
                <div className="container">
                    {loading ? (
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <div key={i} className="h-72 animate-pulse rounded-tile bg-mist" />
                            ))}
                        </div>
                    ) : agents && agents.length > 0 ? (
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {agents.map((agent) => (
                                <AgentCard key={agent._id} agent={agent} />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-panel border border-line bg-white p-12 text-center text-ink-muted">No agents found.</div>
                    )}
                </div>
            </section>
        </Layout>
    );
}

function AgentCard({ agent }) {
    return (
        <article className="flex flex-col rounded-tile border border-line bg-white p-6">
            <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                    <AvatarImage src={agent.photo?.url} alt={agent.username} />
                    <AvatarFallback className="bg-ink font-display text-2xl text-white">
                        {agent.username?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                    <h2 className="truncate font-display text-2xl font-light text-ink">{agent.username}</h2>
                    <p className="text-sm text-ink-muted">Real estate agent</p>
                </div>
            </div>

            <ul className="mt-6 space-y-2.5 text-sm text-ink-soft">
                {agent.email && (
                    <li className="flex items-center gap-3">
                        <Mail className="h-4 w-4 shrink-0 text-terracotta-600" aria-hidden />
                        <span className="truncate">{agent.email}</span>
                    </li>
                )}
                {agent.phone && (
                    <li className="flex items-center gap-3">
                        <Phone className="h-4 w-4 shrink-0 text-terracotta-600" aria-hidden />
                        <span className="tabular-nums">{agent.phone}</span>
                    </li>
                )}
                {(agent.city || agent.state) && (
                    <li className="flex items-center gap-3">
                        <MapPin className="h-4 w-4 shrink-0 text-terracotta-600" aria-hidden />
                        <span>{[agent.city, agent.state].filter(Boolean).join(', ')}</span>
                    </li>
                )}
            </ul>

            <div className="mt-6 flex gap-2 border-t border-line pt-5">
                <Link
                    href={`/agents/${agent._id}`}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-terracotta-600"
                >
                    View properties
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
                {agent.phone && (
                    <a
                        href={`tel:${agent.phone}`}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-ink/20 px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
                    >
                        <Phone className="h-4 w-4" aria-hidden />
                        Call
                    </a>
                )}
            </div>
        </article>
    );
}
