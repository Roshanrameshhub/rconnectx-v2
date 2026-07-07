import asyncio
from app.database import AsyncSessionLocal
from app.models.school import School
from sqlalchemy import select

async def test_schools_query():
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(School).order_by(School.created_at.desc()))
            schools = result.scalars().all()
            print(f"Found {len(schools)} schools")
            for s in schools:
                print(f"  - {s.name} (id: {s.id})")
            print("Query successful!")
        except Exception as e:
            print(f"Error: {e}")
            import traceback
            traceback.print_exc()

asyncio.run(test_schools_query())
