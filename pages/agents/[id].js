import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import Layout from '@/components/Layout';
import SeoHead from '@/components/SeoHead';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Mail, Phone, MapPin } from 'lucide-react';
import { ListingCard, ListingCardSkeleton } from '@/components/property/PropertyCard';
import toast from 'react-hot-toast';

export default function AgentDetails() {
    const router = useRouter();
    const { id } = router.query;
    const [agent, setAgent] = useState(null);
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id) return;

        const fetchAgentData = async () => {
            try {
                setLoading(true);
                const [agentRes, propertiesRes] = await Promise.all([
                    axios.get(`/api/property/agent/${id}`),
                    axios.get(`/api/property/agent/properties/${id}`)
                ]);

                if (agentRes.data.success) {
                    setAgent(agentRes.data.agent);
                }
                if (propertiesRes.data.success) {
                    setProperties(propertiesRes.data.properties);
                }
            } catch (error) {
                toast.error('Failed to fetch agent details');
                console.error(error);
            } finally {
                setLoading(false);
            }
        };

        fetchAgentData();
    }, [id]);

    if (loading) {
        return (
            <Layout>
                <div className="bg-paper">
                    <div className="container space-y-10 py-10">
                        <div className="h-40 animate-pulse rounded-panel bg-mist" />
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <ListingCardSkeleton key={i} />
                            ))}
                        </div>
                    </div>
                </div>
            </Layout>
        );
    }

    if (!agent) {
        return (
            <Layout>
                <div className="container py-24 text-center">
                    <h1 className="font-display text-4xl font-light text-ink">Agent not found.</h1>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <SeoHead
                title={`${agent.username} - Real Estate Agent`}
                description={`View properties by ${agent.username}`}
            />
            <div className="bg-paper">
                <div className="container py-6 sm:py-10">
                    <section className="flex flex-col gap-6 rounded-panel bg-ink p-6 text-white sm:flex-row sm:items-center sm:p-10">
                        <Avatar className="h-24 w-24">
                            <AvatarImage src={agent.photo?.url} alt={agent.username} />
                            <AvatarFallback className="bg-white font-display text-4xl text-ink">
                                {agent.username?.charAt(0).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                            <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Real estate agent</p>
                            <h1 className="mt-2 font-display text-[clamp(2rem,5vw,3.25rem)] font-light leading-none tracking-display">{agent.username}</h1>
                            <ul className="mt-5 flex flex-wrap gap-2 text-sm">
                                {agent.email && (
                                    <li>
                                        <a href={`mailto:${agent.email}`} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/85 hover:border-white">
                                            <Mail className="h-4 w-4 text-terracotta-400" aria-hidden />
                                            {agent.email}
                                        </a>
                                    </li>
                                )}
                                {agent.phone && (
                                    <li>
                                        <a href={`tel:${agent.phone}`} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/85 tabular-nums hover:border-white">
                                            <Phone className="h-4 w-4 text-terracotta-400" aria-hidden />
                                            {agent.phone}
                                        </a>
                                    </li>
                                )}
                                {(agent.city || agent.state) && (
                                    <li className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/85">
                                        <MapPin className="h-4 w-4 text-terracotta-400" aria-hidden />
                                        {[agent.city, agent.state].filter(Boolean).join(', ')}
                                    </li>
                                )}
                            </ul>
                        </div>
                        <div className="flex items-baseline gap-2 sm:flex-col sm:items-end">
                            <span className="font-display text-6xl font-light leading-none tabular-nums">{String(properties.length).padStart(2, '0')}</span>
                            <span className="text-sm text-white/60">{properties.length === 1 ? 'property listed' : 'properties listed'}</span>
                        </div>
                    </section>

                    <section className="mt-10">
                        <h2 className="mb-6 font-display text-3xl font-light tracking-display text-ink">Properties by {agent.username}</h2>
                        {properties.length === 0 ? (
                            <div className="rounded-panel border border-line bg-white p-10 text-center text-ink-muted">
                                No properties listed by this agent yet.
                            </div>
                        ) : (
                            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {properties.map((property) => (
                                    <ListingCard key={property._id} property={property} className="h-full" />
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </Layout>
    );
}
