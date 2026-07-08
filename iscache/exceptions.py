"""Exception hierarchy for isCache distributed cache."""


class CacheException(Exception):
    """Base exception for all cache-related errors.
    
    This is the root exception that all other cache exceptions inherit from.
    Use this for general cache operation failures that don't fit specific categories.
    """
    pass


class NodeUnreachableException(CacheException):
    """Exception raised when a cache node cannot be reached.
    
    This exception is raised when network operations to a cache node fail,
    including connection failures, timeouts, or when all replica nodes for
    a key are unavailable.
    """
    pass


class ReplicationException(CacheException):
    """Exception raised when replication operations fail.
    
    This exception is raised when data cannot be replicated to the required
    number of nodes, particularly when replication to the primary node fails.
    """
    pass


class ConsensusException(CacheException):
    """Exception raised when cluster consensus cannot be achieved.
    
    This exception is raised when the consensus mechanism fails to achieve
    majority agreement for cluster topology changes, even after retry attempts.
    """
    pass


class ConfigurationException(CacheException):
    """Exception raised when invalid configuration parameters are provided.
    
    This exception is raised for configuration errors such as:
    - Invalid eviction policy selection
    - Negative TTL duration
    - Invalid capacity or replication factor
    - Empty node address list
    """
    pass
