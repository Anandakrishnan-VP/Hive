import logging
import os
import sys


def get_logger(name: str = "hive") -> logging.Logger:
    """Returns a configured logger using structured stdout output suitable for local and container logs."""
    logger = logging.getLogger(name)
    if not logging.getLogger().handlers:
        level_name = os.getenv("LOG_LEVEL", "INFO").upper()
        level = getattr(logging, level_name, logging.INFO)
        logging.basicConfig(
            level=level,
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
            stream=sys.stdout,
        )
    return logger
