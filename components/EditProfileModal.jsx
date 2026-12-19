import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { updateProfile } from '@/redux/slices/userSlice';
import { Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { compressImage } from '@/lib/imageCompression';
import { citiesFor } from '@/lib/countryCities';
import { COUNTRY_DEFAULTS, DEFAULT_COUNTRY, normalizeCountryCode, resolveCountry } from '@/lib/countries';

const profileSchema = z.object({
    username: z.string().min(2, 'Username must be at least 2 characters').max(50, 'Username is too long'),
    city: z.string().min(2, 'City must be at least 2 characters').max(50, 'City is too long'),
    state: z.string().min(2, 'State must be at least 2 characters').max(50, 'State is too long'),
});

export default function EditProfileModal({ isOpen, onClose }) {
    const dispatch = useDispatch();
    const { user, loading } = useSelector((state) => state.user);
    const { activeCountries } = useSelector((state) => state.property);
    // The countries an account can belong to: the active ones (India alone if
    // the list hasn't loaded).
    const countryOptions = activeCountries.length ? activeCountries : [COUNTRY_DEFAULTS[DEFAULT_COUNTRY]];
    const [previewUrl, setPreviewUrl] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        phone: '',
        city: '',
        state: '',
        country: DEFAULT_COUNTRY,
    });
    const countryInfo = resolveCountry(formData.country);
    const cities = citiesFor(formData.country);
    const getStateForCity = (name) =>
        cities.find((c) => c.name.toLowerCase() === String(name).trim().toLowerCase())?.state || '';

    useEffect(() => {
        if (user) {
            setFormData({
                username: user.username || '',
                email: user.email || '',
                phone: user.phone || '',
                city: user.city || '',
                state: user.state || '',
                country: normalizeCountryCode(user.country) || DEFAULT_COUNTRY,
            });
            setPreviewUrl(user.photo?.url || null);
            setSelectedFile(null);
        }
    }, [user, isOpen]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (name === 'country') {
            // A city of the old country makes no sense in the new one.
            setFormData((prev) => (prev.country === value ? prev : { ...prev, country: value, city: '', state: '' }));
            return;
        }
        if (name === 'city') {
            const matchedState = getStateForCity(value);
            setFormData((prev) => ({
                ...prev,
                city: value,
                state: matchedState || prev.state,
            }));
            return;
        }
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (file) {
            const compressed = await compressImage(file);
            setSelectedFile(compressed);
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreviewUrl(reader.result);
            };
            reader.readAsDataURL(compressed);
        }
    };

    const handleRemovePhoto = () => {
        setSelectedFile(null);
        setPreviewUrl(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validation = profileSchema.safeParse({
            username: formData.username,
            city: formData.city,
            state: formData.state,
        });
        if (!validation.success) {
            toast.error(validation.error.issues[0]?.message || 'Invalid profile details');
            return;
        }

        try {
            const data = new FormData();
            data.append('username', formData.username);
            data.append('city', formData.city);
            data.append('state', formData.state);
            data.append('country', formData.country);

            // Only append file if a new one was selected
            if (selectedFile) {
                data.append('file', selectedFile);
            }

            await dispatch(updateProfile(data)).unwrap();
            toast.success('Profile updated successfully');
            onClose();
        } catch (error) {
            toast.error(error || 'Failed to update profile');
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Edit Profile</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Profile Photo Section */}
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative">
                            <Avatar className="w-24 h-24">
                                <AvatarImage src={previewUrl} alt="Profile" />
                                <AvatarFallback className="text-2xl">
                                    {formData.username?.charAt(0).toUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                            {previewUrl && (
                                <button
                                    type="button"
                                    onClick={handleRemovePhoto}
                                    className="absolute -top-1 -right-1 bg-destructive rounded-full p-1 text-white hover:bg-destructive/90"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                        <div className="w-full">
                            <Label htmlFor="photo" className="cursor-pointer">
                                <div className="text-center p-2 border-2 border-dashed border-muted-foreground rounded-lg hover:bg-muted transition">
                                    <span className="text-sm text-muted-foreground">
                                        Click to upload photo (Optional)
                                    </span>
                                </div>
                                <input
                                    id="photo"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                            </Label>
                        </div>
                    </div>

                    {/* Form Fields */}
                    <div className="space-y-3">
                        <div>
                            <Label htmlFor="username">Username *</Label>
                            <Input
                                id="username"
                                name="username"
                                value={formData.username}
                                onChange={handleInputChange}
                                placeholder="Enter username"
                                required
                            />
                        </div>
                        <div>
                            <Label htmlFor="email">Email (locked)</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                value={formData.email}
                                readOnly
                                disabled
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                To change email, contact support.
                            </p>
                        </div>
                        <div>
                            <Label htmlFor="phone">Phone (locked)</Label>
                            <Input
                                id="phone"
                                name="phone"
                                value={formData.phone}
                                readOnly
                                disabled
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                To change phone, contact support.
                            </p>
                        </div>
                        {countryOptions.length > 1 && (
                            <div>
                                <Label htmlFor="country">Country</Label>
                                <select
                                    id="country"
                                    name="country"
                                    value={formData.country}
                                    onChange={handleInputChange}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    {countryOptions.map((c) => (
                                        <option key={c.code} value={c.code}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div>
                            <Label htmlFor="city">City *</Label>
                            <Input
                                id="city"
                                name="city"
                                list="profile-cities-datalist"
                                value={formData.city}
                                onChange={handleInputChange}
                                placeholder="Enter city"
                                required
                            />
                            <datalist id="profile-cities-datalist">
                                {cities.map((c) => (
                                    <option key={c.name} value={c.name} />
                                ))}
                            </datalist>
                        </div>
                        <div>
                            <Label htmlFor="state">{countryInfo.region_label} *</Label>
                            <Input
                                id="state"
                                name="state"
                                value={formData.state}
                                onChange={handleInputChange}
                                placeholder="Enter state"
                                required
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading} className="gap-2">
                            {loading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Updating...
                                </>
                            ) : (
                                'Save Changes'
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
