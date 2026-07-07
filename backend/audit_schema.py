import asyncio
from app.database import engine
from sqlalchemy import text

async def audit_schema():
    async with engine.connect() as conn:
        # Check teacher_memberships table
        result = await conn.execute(text(
            "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'teacher_memberships' ORDER BY ordinal_position"
        ))
        print("teacher_memberships table columns:")
        for row in result:
            print(f"  {row[0]}: {row[1]} (nullable: {row[2]})")
        
        # Check schools table
        result = await conn.execute(text(
            "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'schools' ORDER BY ordinal_position"
        ))
        print("\nschools table columns:")
        for row in result:
            print(f"  {row[0]}: {row[1]}")
        
        # Check alembic_version
        result = await conn.execute(text("SELECT version_num FROM alembic_version"))
        print(f"\nCurrent alembic version: {result.scalar()}")

asyncio.run(audit_schema())
