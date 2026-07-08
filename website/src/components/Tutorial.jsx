import { useState } from 'react'
import { Copy, Check, ArrowLeft } from 'lucide-react'
import cacheIcon from '../assets/iscache-icon.png'

const KW = new Set(['import','from','def','class','return','if','else','elif','for','while','in','not','and','or','True','False','None','try','except','with','as','print','raise','pass','break','continue'])
const BUILTIN = new Set(['CacheClient','CacheNode','EvictionPolicy','connect_telemetry','Flask','app','request','jsonify'])
function tokenize(code) {
  const tokens=[]; let i=0
  while(i<code.length){
    if(code[i]==='#'){let j=i;while(j<code.length&&code[j]!=='\n')j++;tokens.push({t:'cmt',v:code.slice(i,j)});i=j;continue}
    if(code[i]==='"'||code[i]==="'"){const q=code[i];let j=i+1;while(j<code.length&&code[j]!==q&&code[j]!=='\n')j++;tokens.push({t:'str',v:code.slice(i,j+1)});i=j+1;continue}
    if(/[a-zA-Z_]/.test(code[i])){let j=i;while(j<code.length&&/[a-zA-Z0-9_]/.test(code[j]))j++;const w=code.slice(i,j);tokens.push({t:KW.has(w)?'kw':BUILTIN.has(w)?'bi':'pl',v:w});i=j;continue}
    if(/[0-9]/.test(code[i])){let j=i;while(j<code.length&&/[0-9.]/.test(code[j]))j++;tokens.push({t:'num',v:code.slice(i,j)});i=j;continue}
    tokens.push({t:'pl',v:code[i]});i++
  }
  return tokens
}
const TC={kw:'#c792ea',bi:'#82aaff',str:'#c3e88d',cmt:'#546e7a',num:'#f78c6c',pl:'#cdd6f4'}
function HL({code}){return<>{tokenize(code).map((t,i)=><span key={i} style={{color:TC[t.t]}}>{t.v}</span>)}</>}

function CB({code}){
  const[copied,set]=useState(false)
  const copy=()=>{navigator.clipboard.writeText(code);set(true);setTimeout(()=>set(false),2000)}
  return(
    <div className="relative group my-4">
      <pre className="bg-surface-1 border border-border rounded-lg p-4 text-xs font-mono overflow-x-auto leading-5 whitespace-pre"><HL code={code}/></pre>
      <button onClick={copy} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-fg-subtle hover:text-brand bg-surface-2 border border-border rounded px-2 py-1 text-[10px] flex items-center gap-1 cursor-pointer">
        {copied?<><Check size={10}/>Copied</>:<><Copy size={10}/>Copy</>}
      </button>
    </div>
  )
}

function Step({n,title,children}){
  return(
    <div className="mb-12">
      <div className="flex items-center gap-3 mb-4">
        <span className="w-7 h-7 rounded-full bg-brand text-black text-xs font-bold flex items-center justify-center shrink-0">{n}</span>
        <h2 className="text-lg font-bold text-white">{title}</h2>
      </div>
      {children}
    </div>
  )
}

function P({children}){return <p className="text-sm text-fg-muted leading-relaxed mb-3">{children}</p>}
function IL({children}){return <code className="font-mono text-xs bg-surface-2 text-brand px-1.5 py-0.5 rounded border border-border">{children}</code>}

export default function Tutorial() {
  return (
    <div className="min-h-screen bg-surface-0">
      <header className="h-14 border-b border-border bg-surface-0/95 backdrop-blur sticky top-0 z-50 flex items-center px-6 gap-4">
        <a href="#" onClick={e=>{e.preventDefault();window.location.hash='#/docs'}} className="flex items-center gap-1.5 text-xs text-fg-muted hover:text-white transition-colors">
          <ArrowLeft size={12}/> Back to docs
        </a>
        <span className="text-fg-subtle text-xs">|</span>
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <img src={cacheIcon} alt="isCache" style={{ width:24, height:24, borderRadius:0, objectFit:'contain', display:'block', flexShrink:0 }} />
          isCache <span className="font-normal text-fg-muted">/ Tutorial</span>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-10">
          <span className="text-xs font-semibold tracking-widest uppercase text-fg-subtle">Tutorial</span>
          <h1 className="text-3xl font-bold text-white mt-2 mb-3">Build a cached API with isCache</h1>
          <p className="text-fg-muted text-base leading-relaxed">
            In this tutorial you will build a small Flask REST API that uses isCache as a local caching layer.
            You will see how to cache expensive database-style lookups, watch live metrics in the dashboard, and use the CLI to inspect the cache state — all running locally alongside your app.
          </p>
          <div className="mt-4 flex items-center gap-4 text-xs text-fg-subtle">
            <span>⏱ ~15 minutes</span>
            <span>·</span>
            <span>Python 3.8+</span>
            <span>·</span>
            <span>pip install iscache[all] flask</span>
          </div>
        </div>

        <Step n="1" title="Install dependencies">
          <P>Install isCache with all extras (CLI + dashboard) and Flask.</P>
          <CB code={`pip install "iscache[all]" flask`}/>
        </Step>

        <Step n="2" title="Create the Flask app with caching">
          <P>Create a file called <IL>app.py</IL>. This API simulates a slow user-lookup (50ms delay) and caches results in isCache so repeated requests are instant.</P>
          <CB code={`# app.py
import time
from flask import Flask, jsonify
from iscache import CacheClient
from iscache.telemetry import connect_telemetry

app = Flask(__name__)

# Create a 3-node cluster with replication factor 2
# Each node holds up to 500 entries using LRU eviction
client = CacheClient(
    node_addresses=["node-1", "node-2", "node-3"],
    replication_factor=2,
)

# Connect to the dashboard daemon (optional — comment out if not running)
connect_telemetry(client, app_name="my-flask-api")


def slow_user_lookup(user_id: int) -> dict:
    """Simulate a slow database query (50ms)."""
    time.sleep(0.05)
    return {"id": user_id, "name": f"User {user_id}", "email": f"user{user_id}@example.com"}


@app.route("/users/<int:user_id>")
def get_user(user_id):
    cache_key = f"user:{user_id}"

    # 1. Try cache first
    cached = client.get(cache_key)
    if cached:
        return jsonify({**cached, "source": "cache"})

    # 2. Cache miss — fetch from "database"
    user = slow_user_lookup(user_id)

    # 3. Store in cache for 60 seconds
    client.set(cache_key, user)

    return jsonify({**user, "source": "db"})


@app.route("/users/<int:user_id>", methods=["DELETE"])
def invalidate_user(user_id):
    client.delete(f"user:{user_id}")
    return jsonify({"status": "invalidated", "id": user_id})


@app.route("/cache/stats")
def cache_stats():
    stats = {}
    for node_id, node in client.nodes.items():
        stats[node_id] = node.get_stats()
    return jsonify(stats)


if __name__ == "__main__":
    app.run(debug=True, port=5000)`}/>
        </Step>

        <Step n="3" title="Start the dashboard (optional)">
          <P>Open two extra terminals to watch what isCache is doing in real time.</P>
          <CB code={`# Terminal 1 — metrics daemon
iscache-daemon

# Terminal 2 — live dashboard (opens browser automatically)
iscache-dashboard`}/>
          <P>Once both are running, start your Flask app:</P>
          <CB code={`# Terminal 3 — your app
python app.py`}/>
        </Step>

        <Step n="4" title="Test the cache">
          <P>Make requests to your API and watch how the second request is served from cache (much faster).</P>
          <CB code={`# First request — cache miss, fetches from "database"
curl http://localhost:5000/users/42
# {"id": 42, "name": "User 42", "email": "user42@example.com", "source": "db"}

# Second request — cache hit, returns instantly
curl http://localhost:5000/users/42
# {"id": 42, "name": "User 42", "email": "user42@example.com", "source": "cache"}

# Check raw stats per node
curl http://localhost:5000/cache/stats

# Invalidate the cache entry
curl -X DELETE http://localhost:5000/users/42`}/>
        </Step>

        <Step n="5" title="Inspect with the CLI">
          <P>While your app is running, open the interactive CLI to inspect cache state directly.</P>
          <CB code={`iscache-cli --nodes node-1,node-2,node-3

iscache> GET user:42
{"id": 42, "name": "User 42", "email": "user42@example.com"}

iscache> STATS
NODE                 HITS   MISSES  EVICTIONS
--------------------------------------------------
node-1                 12        4          0
node-2                  8        2          0
node-3                  5        1          0

iscache> TOPOLOGY
Version  : 1
Hash ring: node-1, node-2, node-3

iscache> NODES
NODE                 POLICY      CAPACITY     SIZE
----------------------------------------------------
node-1               LRU             1000        3
node-2               LRU             1000        1
node-3               LRU             1000        2`}/>
        </Step>

        <Step n="6" title="Add TTL eviction for session tokens">
          <P>You can mix eviction policies per node. Here is how to store short-lived session tokens alongside user data.</P>
          <CB code={`from iscache import CacheClient
from iscache.node import CacheNode
from iscache.models import EvictionPolicy

# Regular LRU cluster for user data
user_cache = CacheClient(["n1", "n2"], replication_factor=2)

# Dedicated TTL node for session tokens (expire after 30 minutes)
session_node = CacheNode(
    node_id="sessions",
    capacity=10000,
    eviction_policy=EvictionPolicy.TTL,
    ttl_seconds=1800,   # 30 minutes
)

def store_session(token: str, user_id: int):
    session_node.set(f"session:{token}", {"user_id": user_id})

def get_session(token: str):
    return session_node.get(f"session:{token}")   # returns None if expired

# Clean up when done
# session_node.stop()`}/>
        </Step>

        <Step n="7" title="Dynamic topology — add a node under load">
          <P>isCache lets you add nodes while your app is running, without downtime. The hash ring updates immediately and the replication manager rebuilds automatically.</P>
          <CB code={`# Add node-4 while the app is serving traffic
client.add_node("node-4", capacity=1000)

# Confirm the ring updated
topo = client.get_topology()
print(topo.hash_ring_state)   # ['node-1', 'node-2', 'node-3', 'node-4']
print(topo.version)            # 2 (incremented)

# Remove a node gracefully
client.remove_node("node-3")
print(client.get_topology().hash_ring_state)   # ['node-1', 'node-2', 'node-4']`}/>
        </Step>

        <div className="mt-12 pt-8 border-t border-border">
          <h2 className="text-base font-semibold text-white mb-3">What you built</h2>
          <ul className="text-sm text-fg-muted space-y-1.5 list-none">
            {['A Flask REST API with isCache as a local cache layer','Cache-aside pattern: check cache → miss → fetch → store','TTL-based session storage with automatic expiry','Live metrics visible in the web dashboard','CLI inspection of cache state while the app runs','Runtime topology changes without restarting the app'].map(i=>(
              <li key={i} className="flex items-start gap-2"><span className="text-brand mt-0.5">✓</span>{i}</li>
            ))}
          </ul>
          <div className="mt-6 flex gap-3">
            <button onClick={()=>{window.location.hash='#/docs'}} className="text-sm text-fg-muted hover:text-white border border-border px-4 py-2 rounded-lg transition-colors bg-transparent cursor-pointer">
              ← Back to docs
            </button>
            <a href="https://github.com/047pegasus/iscache" target="_blank" rel="noreferrer" className="text-sm text-brand hover:text-white border border-brand/30 hover:border-brand/60 px-4 py-2 rounded-lg transition-colors">
              View on GitHub →
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
