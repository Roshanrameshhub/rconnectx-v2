import asyncio
from app.database import engine
from sqlalchemy import text

async def fix_alembic():
    async with engine.connect() as conn:
        # Check current version
        result = await conn.execute(text("SELECT version_num FROM alembic_version"))
        current = result.scalar()
        print(f"Current version: {current}")
        
        # Set to 015_school_erp
        await conn.execute(text("UPDATE alembic_version SET version_num = '015_school_erp'"))
        await conn.commit()
        print("Set version to 015_school_erp")

asyncio.run(fix_alembic())
