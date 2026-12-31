import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://rmsuadqoemldlwjynkey.supabase.co';

const SUPABASE_KEY = 'sb_publishable_BsvhTgxYwCrAFRqhHVU1bQ_vYnKVzDV';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);