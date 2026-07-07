import asyncio
from app.database import engine
from sqlalchemy import text

async def check_schema():
    async with engine.connect() as conn:
        result = await conn.execute(text(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'schools' ORDER BY ordinal_position"
        ))
        print("Schools table columns:")
        for row in result:
            print(f"  {row[0]}: {row[1]}")

asyncio.run(check_schema())
