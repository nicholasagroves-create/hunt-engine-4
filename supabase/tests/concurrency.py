import concurrent.futures as cf
import subprocess
import threading

def sql(query):
    return subprocess.run(['psql','-X','-qAt','-v','ON_ERROR_STOP=1','-c',query],capture_output=True,text=True)

def ok(query):
    r=sql(query)
    assert r.returncode==0,r.stderr
    return r.stdout.strip()

def race(queries):
    barrier=threading.Barrier(len(queries))
    def run(q):
        barrier.wait(timeout=20)
        return sql(q)
    with cf.ThreadPoolExecutor(max_workers=len(queries)) as pool:
        return list(pool.map(run,queries))

h='v1:'+'a'*32+':'+'b'*64
ok("insert into hunt_private.adventures values ('race','Race',true)")
try:
    for mode in ('payment','id'):
        queries=[]
        for i in range(8):
            pid=f'RC-{100000+i if mode=="payment" else 200000}'
            payment='race-payment' if mode=='payment' else f'race-id-{i}'
            queries.append(f"set role service_role; select hunt_private.issue_pass('race','{pid}','{h}','purchase','{payment}')")
        results=race(queries)
        assert sum(r.returncode==0 for r in results)==1,[(r.returncode,r.stderr) for r in results]
        assert all('duplicate key' in r.stderr for r in results if r.returncode),[r.stderr for r in results]
    assert ok("select count(*) from hunt_private.passes where adventure_id='race'")=='2'
    assert ok("select count(*) from hunt_private.progress s join hunt_private.passes p on p.id=s.pass_id where p.adventure_id='race'")=='2'
    p=ok("select id from hunt_private.passes where adventure_id='race' limit 1")
    results=race([f"set role service_role; select hunt_private.create_session('{p}',0,'{i:064x}')" for i in range(8)])
    assert all(r.returncode==0 and r.stdout.strip() for r in results),[r.stderr for r in results]
    assert ok(f"select count(*) from hunt_private.sessions where pass_id='{p}' and revoked_at is null")=='1'
    assert ok(f"select count(*) from hunt_private.sessions s cross join lateral hunt_private.validate_session(s.token_digest) v where s.pass_id='{p}'")=='1'
    results=race(["set role service_role; select hunt_private.consume_recovery_attempt('race-bucket',5,900)"]*12)
    assert all(r.returncode==0 for r in results),[r.stderr for r in results]
    assert sum(r.stdout.strip()=='t' for r in results)==5
    print('Concurrent issuance, session replacement and rate limits passed')
finally:
    ok("delete from hunt_private.sessions where pass_id in (select id from hunt_private.passes where adventure_id='race'); delete from hunt_private.progress where pass_id in (select id from hunt_private.passes where adventure_id='race'); delete from hunt_private.passes where adventure_id='race'; delete from hunt_private.adventures where id='race'; delete from hunt_private.recovery_limits where bucket_digest='race-bucket'")
