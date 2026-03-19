import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  'https://ymdnaozryredoctqgpll.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InltZG5hb3pyeXJlZG9jdHFncGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM4NjI1MjUsImV4cCI6MjA4OTQzODUyNX0.ZhfbOua9ziOQyvAZ13UVFSEi5U7KIR7Qn-hSCHpwvG8'
);
