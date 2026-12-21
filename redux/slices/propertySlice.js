import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { INDIA_CITIES } from '@/lib/indiaCities';
import { DEFAULT_COUNTRY } from '@/lib/countries';
import axios from 'axios';

const API_URL = '/api/property';

// Top cities data
export const TOP_CITIES = [
    { name: 'Mumbai', state: 'Maharashtra', image: '/cities/mumbai.jpg' },
    { name: 'Delhi', state: 'Delhi', image: '/cities/delhi.jpg' },
    { name: 'Bangalore', state: 'Karnataka', image: '/cities/bangalore.jpg' },
    { name: 'Hyderabad', state: 'Telangana', image: '/cities/hyderabad.jpg' },
    { name: 'Chennai', state: 'Tamil Nadu', image: '/cities/chennai.jpg' },
    { name: 'Pune', state: 'Maharashtra', image: '/cities/pune.jpg' },
    { name: 'Kolkata', state: 'West Bengal', image: '/cities/kolkata.jpg' },
    { name: 'Ahmedabad', state: 'Gujarat', image: '/cities/ahmedabad.jpg' },
];

export const OTHER_CITIES = [
    { name: 'Jaipur', state: 'Rajasthan' },
    { name: 'Lucknow', state: 'Uttar Pradesh' },
    { name: 'Chandigarh', state: 'Punjab' },
    { name: 'Indore', state: 'Madhya Pradesh' },
    { name: 'Nagpur', state: 'Maharashtra' },
    { name: 'Bhopal', state: 'Madhya Pradesh' },
    { name: 'Goa', state: 'Goa' },
    { name: 'Kochi', state: 'Kerala' },
    { name: 'Coimbatore', state: 'Tamil Nadu' },
    { name: 'Visakhapatnam', state: 'Andhra Pradesh' },
    { name: 'Surat', state: 'Gujarat' },
    { name: 'Vadodara', state: 'Gujarat' },
];

// Expanded India cities list
export { INDIA_CITIES };

// Get latest properties
export const getLatestProperties = createAsyncThunk(
    'property/getLatest',
    async (_, { rejectWithValue, getState }) => {
        try {
            const country = getState().property.selectedCountry;
            const { data } = await axios.get(`${API_URL}/latest`, { params: { country } });
            return data.properties;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch properties');
        }
    }
);

// Get properties by city
export const getPropertiesByCity = createAsyncThunk(
    'property/getByCity',
    async (city, { rejectWithValue, getState }) => {
        try {
            // The country being browsed: a city name alone can exist in two countries.
            const country = getState().property.selectedCountry;
            const { data } = await axios.get(`${API_URL}/latest`, { params: { city, country } });
            return { city, properties: data.properties || [] };
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch properties');
        }
    }
);

// Search properties
export const searchProperties = createAsyncThunk(
    'property/search',
    async (searchParams, { rejectWithValue }) => {
        try {
            const { data } = await axios.post(`${API_URL}/search`, searchParams);
            return data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Search failed');
        }
    }
);

// Get single property
export const getProperty = createAsyncThunk(
    'property/getOne',
    async (id, { rejectWithValue }) => {
        try {
            const { data } = await axios.get(`${API_URL}/${id}`);
            return data.property;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch property');
        }
    }
);

const propertySlice = createSlice({
    name: 'property',
    initialState: {
        properties: [],
        cityProperties: [],
        // The city picked in each country: { IN: 'Pune', AE: '' }. '' or a
        // missing key = All cities. Pages read the one for their URL country
        // (lib/useCity.js), so one country never shows the other's city.
        cityByCountry: {},
        // The country being browsed (lib/countryPreference.js). Until _app has
        // read the cookie, countryReady is false and country-scoped pages wait.
        selectedCountry: DEFAULT_COUNTRY,
        countryReady: false,
        // Active countries from /api/countries; the switcher shows when > 1.
        activeCountries: [],
        currentProperty: null,
        loading: false,
        cityLoading: false,
        total: 0,
        page: 1,
        perPage: 12,
        hasMore: false,
        error: null,
    },
    reducers: {
        clearCurrentProperty: (state) => {
            state.currentProperty = null;
        },
        // { country, city }: one country's pick ('' clears it).
        setCityFor: (state, action) => {
            const { country, city } = action.payload || {};
            if (country) state.cityByCountry[country] = city || '';
        },
        // Every country's pick at once (loaded from the browser on start).
        setCities: (state, action) => {
            state.cityByCountry = { ...(action.payload || {}) };
        },
        setSelectedCountry: (state, action) => {
            state.selectedCountry = action.payload;
            state.countryReady = true;
        },
        setActiveCountries: (state, action) => {
            state.activeCountries = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(getLatestProperties.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(getLatestProperties.fulfilled, (state, action) => {
                state.loading = false;
                state.properties = action.payload;
            })
            .addCase(getLatestProperties.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(getPropertiesByCity.pending, (state) => {
                state.cityLoading = true;
                state.error = null;
            })
            .addCase(getPropertiesByCity.fulfilled, (state, action) => {
                state.cityLoading = false;
                state.cityProperties = action.payload.properties;
            })
            .addCase(getPropertiesByCity.rejected, (state, action) => {
                state.cityLoading = false;
                state.error = action.payload;
            })
            .addCase(searchProperties.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(searchProperties.fulfilled, (state, action) => {
                state.loading = false;
                state.properties = action.payload.properties || [];
                // Every match across all pages (null if the API didn't send it).
                state.total = Number.isFinite(action.payload.total) ? action.payload.total : null;
                state.page = action.payload.page || 1;
                state.perPage = action.payload.perPage || 12;
                state.hasMore = action.payload.hasMore || false;
            })
            .addCase(searchProperties.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            .addCase(getProperty.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(getProperty.fulfilled, (state, action) => {
                state.loading = false;
                state.currentProperty = action.payload;
            })
            .addCase(getProperty.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            });
    },
});

export const { clearCurrentProperty, setCityFor, setCities, setSelectedCountry, setActiveCountries } = propertySlice.actions;
export default propertySlice.reducer;
