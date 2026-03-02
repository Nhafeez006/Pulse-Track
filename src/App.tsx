import React, { useState, useEffect } from 'react';
import { Play, Pause, Square, Activity, Heart, Footprints, Music, Settings, Info } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';

export default function App() {
  const [spotifyToken, setSpotifyToken] = useState<string | null>(null);
  const [fitToken, setFitToken] = useState<string | null>(null);
  
  const [steps, setSteps] = useState<number | null>(null);
  const [heartRate, setHeartRate] = useState<number | null>(null);
  
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<string | null>(null);

  // Timer state
  const [timerActive, setTimerActive] = useState(false);
  const [time, setTime] = useState(0); // in seconds
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [countdownTarget, setCountdownTarget] = useState(1800); // 30 mins default

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      if (event.data?.type === 'SPOTIFY_AUTH_SUCCESS') {
        setSpotifyToken(event.data.token);
      }
      if (event.data?.type === 'FIT_AUTH_SUCCESS') {
        setFitToken(event.data.token);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    let interval: any = null;
    if (timerActive) {
      interval = setInterval(() => {
        setTime((time) => {
          if (timerMode === 'countdown' && time >= countdownTarget) {
            setTimerActive(false);
            return time;
          }
          return time + 1;
        });
      }, 1000);
    } else if (!timerActive && time !== 0) {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [timerActive, time, timerMode, countdownTarget]);

  useEffect(() => {
    if (spotifyToken) {
      fetch('https://api.spotify.com/v1/me/playlists', {
        headers: { Authorization: `Bearer ${spotifyToken}` }
      })
        .then(res => res.json())
        .then(data => {
          if (data.items) setPlaylists(data.items);
        })
        .catch(err => console.error('Error fetching playlists:', err));
    }
  }, [spotifyToken]);

  useEffect(() => {
    if (fitToken) {
      fetchFitData();
    }
  }, [fitToken]);

  const fetchFitData = async () => {
    if (!fitToken) return;
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfDay = now.getTime();

    try {
      // Fetch Steps
      const stepsRes = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${fitToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          aggregateBy: [{
            dataTypeName: 'com.google.step_count.delta',
            dataSourceId: 'derived:com.google.step_count.delta:com.google.android.gms:estimated_steps'
          }],
          bucketByTime: { durationMillis: 86400000 },
          startTimeMillis: startOfDay,
          endTimeMillis: endOfDay
        })
      });
      const stepsData = await stepsRes.json();
      const stepCount = stepsData.bucket?.[0]?.dataset?.[0]?.point?.[0]?.value?.[0]?.intVal || 0;
      setSteps(stepCount);

      // Fetch Heart Rate
      const hrRes = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${fitToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          aggregateBy: [{
            dataTypeName: 'com.google.heart_rate.bpm',
            dataSourceId: 'derived:com.google.heart_rate.bpm:com.google.android.gms:merge_heart_rate_bpm'
          }],
          bucketByTime: { durationMillis: 86400000 },
          startTimeMillis: startOfDay,
          endTimeMillis: endOfDay
        })
      });
      const hrData = await hrRes.json();
      const hrValue = hrData.bucket?.[0]?.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal || 0;
      setHeartRate(Math.round(hrValue));
    } catch (error) {
      console.error('Error fetching Fit data:', error);
    }
  };

  const handleSpotifyConnect = async () => {
    try {
      const response = await fetch(`/api/spotify/url?origin=${encodeURIComponent(window.location.origin)}`);
      const { url } = await response.json();
      window.open(url, 'oauth_popup', 'width=600,height=700');
    } catch (error) {
      console.error('Failed to get Spotify URL', error);
    }
  };

  const handleFitConnect = async () => {
    try {
      const response = await fetch(`/api/fit/url?origin=${encodeURIComponent(window.location.origin)}`);
      const { url } = await response.json();
      window.open(url, 'oauth_popup', 'width=600,height=700');
    } catch (error) {
      console.error('Failed to get Fit URL', error);
    }
  };

  const formatTime = (seconds: number) => {
    let displaySeconds = seconds;
    if (timerMode === 'countdown') {
      displaySeconds = Math.max(0, countdownTarget - seconds);
    }
    const h = Math.floor(displaySeconds / 3600);
    const m = Math.floor((displaySeconds % 3600) / 60);
    const s = displaySeconds % 60;
    return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
              <Activity className="text-emerald-500" size={32} />
              PulseTrack
            </h1>
            <p className="text-zinc-400 mt-1">Your personal health & workout companion</p>
          </div>
          <div className="flex gap-3">
            {!fitToken && (
              <button onClick={handleFitConnect} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
                <Activity size={16} /> Connect Google Fit
              </button>
            )}
            {!spotifyToken && (
              <button onClick={handleSpotifyConnect} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
                <Music size={16} /> Connect Spotify
              </button>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Health Stats */}
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-zinc-400 font-medium">Daily Steps</h3>
                <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
                  <Footprints size={20} />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white">{steps !== null ? steps.toLocaleString() : '--'}</span>
                <span className="text-zinc-500 text-sm">steps</span>
              </div>
              {!fitToken && <p className="text-xs text-zinc-500 mt-4 flex items-center gap-1"><Info size={12}/> Connect Google Fit to view</p>}
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-zinc-400 font-medium">Heart Rate</h3>
                <div className="p-2 bg-rose-500/10 rounded-lg text-rose-500">
                  <Heart size={20} />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white">{heartRate !== null && heartRate > 0 ? heartRate : '--'}</span>
                <span className="text-zinc-500 text-sm">bpm</span>
              </div>
              {!fitToken && <p className="text-xs text-zinc-500 mt-4 flex items-center gap-1"><Info size={12}/> Connect Google Fit to view</p>}
            </div>
          </div>

          {/* Workout Timer */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-zinc-400 font-medium">Workout Timer</h3>
              <div className="flex bg-zinc-800 rounded-lg p-1">
                <button 
                  onClick={() => { setTimerMode('stopwatch'); setTime(0); setTimerActive(false); }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${timerMode === 'stopwatch' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  Stopwatch
                </button>
                <button 
                  onClick={() => { setTimerMode('countdown'); setTime(0); setTimerActive(false); }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${timerMode === 'countdown' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                  Countdown
                </button>
              </div>
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center py-4">
              <div className="text-5xl font-mono font-bold tracking-tight text-white mb-8">
                {formatTime(time)}
              </div>
              
              {timerMode === 'countdown' && !timerActive && time === 0 && (
                <div className="mb-6 w-full">
                  <label className="block text-xs text-zinc-500 mb-2 text-center">Set Target Time (minutes)</label>
                  <input 
                    type="range" 
                    min="5" max="120" step="5"
                    value={countdownTarget / 60}
                    onChange={(e) => setCountdownTarget(parseInt(e.target.value) * 60)}
                    className="w-full accent-emerald-500"
                  />
                  <div className="text-center text-sm text-zinc-400 mt-2">{countdownTarget / 60} mins</div>
                </div>
              )}

              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setTimerActive(!timerActive)}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${timerActive ? 'bg-amber-500/20 text-amber-500 hover:bg-amber-500/30' : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'}`}
                >
                  {timerActive ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                </button>
                <button 
                  onClick={() => { setTimerActive(false); setTime(0); }}
                  className="w-14 h-14 rounded-full flex items-center justify-center bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white transition-colors"
                >
                  <Square size={20} fill="currentColor" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Music Section */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-medium text-white flex items-center gap-2">
              <Music className="text-emerald-500" size={20} />
              Workout Music
            </h3>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {!spotifyToken ? (
                <div className="text-center py-12 bg-zinc-950/50 rounded-xl border border-zinc-800/50">
                  <Music className="mx-auto text-zinc-600 mb-3" size={32} />
                  <p className="text-zinc-400 text-sm mb-4">Connect Spotify to view your playlists</p>
                  <button onClick={handleSpotifyConnect} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors">
                    Connect Spotify
                  </button>
                </div>
              ) : playlists.length === 0 ? (
                <p className="text-zinc-500 text-sm">No playlists found.</p>
              ) : (
                playlists.map((playlist) => (
                  <button
                    key={playlist.id}
                    onClick={() => setSelectedPlaylist(playlist.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left ${selectedPlaylist === playlist.id ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'}`}
                  >
                    {playlist.images?.[0]?.url ? (
                      <img src={playlist.images[0].url} alt={playlist.name} className="w-12 h-12 rounded-md object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-12 h-12 rounded-md bg-zinc-800 flex items-center justify-center">
                        <Music size={20} className="text-zinc-500" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <p className="text-sm font-medium text-white truncate">{playlist.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{playlist.tracks.total} tracks</p>
                    </div>
                  </button>
                ))
              )}
            </div>
            
            <div className="lg:col-span-2">
              {selectedPlaylist ? (
                <iframe
                  title="Spotify Embed: Recommendation Playlist"
                  src={`https://open.spotify.com/embed/playlist/${selectedPlaylist}?utm_source=generator&theme=0`}
                  width="100%"
                  height="400"
                  frameBorder="0"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="rounded-xl"
                ></iframe>
              ) : (
                <div className="w-full h-[400px] bg-zinc-950/50 border border-zinc-800/50 rounded-xl flex flex-col items-center justify-center text-zinc-500">
                  <Music size={48} className="mb-4 opacity-20" />
                  <p>Select a playlist to start listening</p>
                  <p className="text-xs mt-2 text-zinc-600">Works with Spotify Free & Premium</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Setup Instructions */}
        <div className="bg-blue-950/20 border border-blue-900/30 rounded-2xl p-6">
          <h3 className="text-blue-400 font-medium mb-4 flex items-center gap-2">
            <Info size={18} />
            OAuth Setup Instructions
          </h3>
          <div className="space-y-4 text-sm text-zinc-300">
            <p>To use the real integrations, you need to configure the OAuth providers:</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h4 className="font-medium text-white">Google Fit Setup</h4>
                <ol className="list-decimal list-inside space-y-1 text-zinc-400">
                  <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">Google Cloud Console</a></li>
                  <li>Enable "Fitness API"</li>
                  <li>Create OAuth Client ID (Web Application)</li>
                  <li>Add Callback URL: <code className="bg-zinc-900 px-1 py-0.5 rounded text-xs">{window.location.origin}/api/fit/callback</code></li>
                  <li>Set <code className="text-xs">GOOGLE_CLIENT_ID</code> and <code className="text-xs">GOOGLE_CLIENT_SECRET</code> in AI Studio Secrets</li>
                </ol>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium text-white">Spotify Setup</h4>
                <ol className="list-decimal list-inside space-y-1 text-zinc-400">
                  <li>Go to <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">Spotify Developer Dashboard</a></li>
                  <li>Create an App</li>
                  <li>Add Redirect URI: <code className="bg-zinc-900 px-1 py-0.5 rounded text-xs">{window.location.origin}/api/spotify/callback</code></li>
                  <li>Set <code className="text-xs">SPOTIFY_CLIENT_ID</code> and <code className="text-xs">SPOTIFY_CLIENT_SECRET</code> in AI Studio Secrets</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

      </div>
      <Analytics />
    </div>
  );
}
